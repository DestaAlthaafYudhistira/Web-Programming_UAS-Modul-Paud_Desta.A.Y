import Spinner from 'react-bootstrap/Spinner';
import Modal from 'react-bootstrap/Modal';
import Button from 'react-bootstrap/Button';

/** Indikator loading untuk seluruh permintaan data (Read dengan loading state). */
export function Loading({ label = 'Memuat data...' }) {
  return (
    <div className="text-center py-5">
      <Spinner animation="border" variant="primary" role="status" />
      <div className="mt-2 text-muted small">{label}</div>
    </div>
  );
}

export function PageHeader({ title, subtitle, children }) {
  return (
    <header className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3 mt-1">
      <div className="w-min-0">
        <h1 className="h4 fw-bold page-title mb-1">{title}</h1>
        {subtitle && <div className="text-muted small">{subtitle}</div>}
      </div>
      {children && <div className="d-flex flex-wrap gap-2">{children}</div>}
    </header>
  );
}

export function EmptyState({ title = 'Belum ada data', hint, children }) {
  return (
    <section className="card card-body text-center text-muted py-5">
      <i className="bi bi-inbox fs-2 d-block mb-2" aria-hidden="true" />
      <div className="fw-semibold text-dark">{title}</div>
      {hint && <div className="small mt-1">{hint}</div>}
      {children && <div className="mt-3 d-flex justify-content-center gap-2">{children}</div>}
    </section>
  );
}

/** Modal konfirmasi (wajib untuk setiap aksi hapus). */
export function ConfirmModal({
  show,
  busy = false,
  title = 'Konfirmasi',
  message,
  confirmLabel = 'Ya, hapus',
  onCancel,
  onConfirm,
}) {
  return (
    <Modal show={show} onHide={onCancel} centered size="sm">
      <Modal.Header closeButton>
        <Modal.Title className="fs-6">{title}</Modal.Title>
      </Modal.Header>
      <Modal.Body className="text-secondary">{message}</Modal.Body>
      <Modal.Footer>
        <Button variant="secondary" onClick={onCancel} disabled={busy}>
          Batal
        </Button>
        <Button variant="danger" onClick={onConfirm} disabled={busy}>
          {busy ? 'Memproses...' : confirmLabel}
        </Button>
      </Modal.Footer>
    </Modal>
  );
}
