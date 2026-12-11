// ============================================================
// Edge Function: create-teacher
// ============================================================
// Dipanggil aplikasi SI-PAUD dari menu "Data Guru" (khusus Kepala
// Sekolah) untuk mengelola akun guru:
//   { action: "upsert",     teacher: { id?, email, full_name, phone, class_id, is_active } }
//   { action: "deactivate", teacher: { id } }
//   { action: "activate",   teacher: { id } }
//   { action: "delete",     teacher: { id } }
//
// "upsert" membuat akun auth Supabase TANPA kata sandi (login hanya
// lewat kode OTP email, email_confirm otomatis true) lalu menyimpan
// biodata + kelas di tabel profiles. Email yang sudah digunakan akun
// lain ditolak agar profil Kepala Sekolah tidak tertimpa.
//
// Deploy: supabase functions deploy create-teacher
// ============================================================
import { createClient } from "@supabase/supabase-js";

declare const Deno: {
  env: {
    get(name: string): string | undefined;
  };
  serve(handler: (req: Request) => Response | Promise<Response>): void;
};

const CORS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });
}

const cleanMail = (email: unknown) => String(email ?? "").trim().toLowerCase();

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "Metode tidak didukung" }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

  // Klien atas nama pemanggil (memverifikasi JWT dari header Authorization).
  const caller = createClient(supabaseUrl, serviceKey, {
    global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
  });
  // Klien service role (melewati RLS) untuk mengelola auth.users & profiles.
  const admin = createClient(supabaseUrl, serviceKey);

  try {
    const { data: auth } = await caller.auth.getUser();
    const callerId = auth?.user?.id;
    if (!callerId) return json({ error: "Tidak terautentikasi" }, 401);

    const { data: profile } = await admin
      .from("profiles")
      .select("id, role")
      .eq("id", callerId)
      .single();
    if (!profile || profile.role !== "kepsek") {
      return json({ error: "Hanya Kepala Sekolah yang boleh mengelola data guru" }, 403);
    }

    const body = await req.json();
    const action = String(body.action ?? "upsert");
    const t = body.teacher ?? {};

    /* ---------------- upsert biodata guru ---------------- */
    if (action === "upsert") {
      const email = cleanMail(t.email);
      const fullName = String(t.full_name ?? "").trim();
      if (!email || !fullName) return json({ error: "Nama dan email wajib diisi" }, 400);

      const teacherId = typeof t.id === "string" && t.id.trim() ? t.id : null;
      if (teacherId) {
        const { data: existingProfile, error: profileError } = await admin
          .from("profiles")
          .select("id, role")
          .eq("id", teacherId)
          .maybeSingle();
        if (profileError) return json({ error: profileError.message }, 500);
        if (!existingProfile) return json({ error: "Profil guru tidak ditemukan" }, 404);
        if (existingProfile.role !== "guru") {
          return json({ error: "Akun ini bukan profil guru dan tidak dapat diubah dari halaman Data Guru" }, 409);
        }
      }

      const { data: matchingProfiles, error: matchingProfilesError } = await admin
        .from("profiles")
        .select("id, email, role")
        .ilike("email", email);
      if (matchingProfilesError) return json({ error: matchingProfilesError.message }, 500);
      const profileConflict = (matchingProfiles ?? []).find(
        (candidate: { id: string; email: string | null; role: string }) =>
          cleanMail(candidate.email) === email && candidate.id !== teacherId,
      );
      if (profileConflict) {
        return json({
          error: profileConflict.role === "kepsek"
            ? "Email sudah digunakan akun Kepala Sekolah."
            : "Email sudah digunakan akun lain.",
        }, 409);
      }

      let matchingAuthUser: { id: string; email?: string | null } | null = null;
      for (let page = 1; ; page += 1) {
        const { data: listed, error: listError } = await admin.auth.admin.listUsers({
          page,
          perPage: 1000,
        });
        if (listError) return json({ error: listError.message }, 500);
        const pageUsers = listed?.users ?? [];
        matchingAuthUser = pageUsers.find(
          (user: { id: string; email?: string | null }) => cleanMail(user.email) === email,
        ) ?? null;
        if (matchingAuthUser || pageUsers.length < 1000) break;
      }

      if (matchingAuthUser && matchingAuthUser.id !== teacherId) {
        return json({ error: "Email sudah terdaftar pada akun lain. Gunakan email yang berbeda." }, 409);
      }

      let userId = teacherId;
      if (!userId) {
        // Buat akun auth BARU tanpa kata sandi -> login hanya via OTP.
        const { data: created, error } = await admin.auth.admin.createUser({
          email,
          email_confirm: true,
          user_metadata: { full_name: fullName, phone: t.phone ?? "" },
        });
        if (error) return json({ error: error.message }, 400);
        userId = created.user.id;
      } else {
        // Email guru diubah -> perbarui juga akun auth-nya.
        const { error } = await admin.auth.admin.updateUserById(userId, {
          email,
          email_confirm: true,
          user_metadata: { full_name: fullName, phone: t.phone ?? "" },
        });
        if (error) return json({ error: error.message }, 400);
      }

      const { data: saved, error: perr } = await admin
        .from("profiles")
        .upsert({
          id: userId,
          email,
          full_name: fullName,
          phone: String(t.phone ?? ""),
          class_id: t.class_id ?? null,
          role: "guru",
          is_active: t.is_active !== false,
        })
        .select()
        .single();
      if (perr) return json({ error: perr.message }, 400);
      return json({ profile: saved });
    }

    /* ---------------- aktif / nonaktif ---------------- */
    if (action === "activate" || action === "deactivate") {
      if (!t.id) return json({ error: "ID guru wajib diisi" }, 400);
      const { data: saved, error } = await admin
        .from("profiles")
        .update({ is_active: action === "activate" })
        .eq("id", t.id)
        .select()
        .single();
      if (error) return json({ error: error.message }, 400);
      return json({ profile: saved });
    }

    /* ---------------- hapus guru ---------------- */
    if (action === "delete") {
      if (!t.id) return json({ error: "ID guru wajib diisi" }, 400);
      const { error: perr } = await admin.from("profiles").delete().eq("id", t.id);
      if (perr) return json({ error: perr.message }, 400);
      const { error: aerr } = await admin.auth.admin.deleteUser(t.id);
      if (aerr) return json({ error: aerr.message }, 400);
      return json({ ok: true });
    }

    return json({ error: `Aksi tidak dikenal: ${action}` }, 400);
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : "Kesalahan server" }, 500);
  }
});
