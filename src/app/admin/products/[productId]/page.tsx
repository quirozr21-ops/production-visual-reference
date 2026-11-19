import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { getControlledProduct } from "@/lib/data/revisions";
import {
  listPublicAktSpecifications,
  listPublicAktWiringDiagrams,
  listPublicRevisionControlNotices,
} from "@/lib/public-pdf-documents";
import { updateProductMetadata } from "../actions";

function statusClass(status: string) {
  if (status === "approved") return "status success compact";
  if (status === "awaiting_approval") return "status warning compact";
  if (status === "rejected") return "status danger compact";
  return "status neutral compact";
}

export default async function ControlledProductPage({
  params,
  searchParams,
}: {
  params: Promise<{ productId: string }>;
  searchParams: Promise<{ error?: string; updated?: string }>;
}) {
  const user = await requireRole(["quality", "engineering", "document_control", "administrator"]);
  const { productId } = await params;
  const query = await searchParams;
  const product = await getControlledProduct(productId);
  if (!product) notFound();

  const aktSpecifications = product.current_approved_visual_revision
    ? await listPublicAktSpecifications(product.part_number)
    : [];

  const wiringDiagrams = product.current_approved_visual_revision
    ? await listPublicAktWiringDiagrams(product.part_number)
    : [];

  const revisionControlNotices = product.current_approved_visual_revision
    ? await listPublicRevisionControlNotices(product.part_number)
    : [];

  const encodedPartNumber = encodeURIComponent(product.part_number);

  const canAuthor = user.role === "engineering" || user.role === "administrator";
  const canEditMetadata =
    user.role === "engineering" ||
    user.role === "document_control" ||
    user.role === "administrator";

  return (
    <main className="shell stack">
      <div className="toolbar">
        <Link href="/admin">← Dashboard</Link>
        <Link className="button secondary small" href={`/p/${encodeURIComponent(product.part_number)}`}>
          Operator View
        </Link>
      </div>

      <section className="card">
        <div className="eyebrow">CONTROLLED PRODUCT RECORD</div>
        <h1>{product.part_number}</h1>
        <h2>{product.description}</h2>
        <dl className="meta">
          <dt>Engineering Rev</dt><dd>{product.current_engineering_revision ?? "Not set"}</dd>
          <dt>Approved Visual Rev</dt><dd>{product.current_approved_visual_revision ?? "None"}</dd>
          <dt>Functional Work Instructions Part Number</dt><dd>{product.work_instruction_number ?? "—"}</dd>
          <dt>AKT Wiring Diagram Part Number</dt>
          <dd>{product.akt_wiring_diagram_part_number ?? "—"}</dd>
          <dt>Final Inspection Part Number</dt><dd>{product.final_inspection_part_number ?? "—"}</dd>
          <dt>Status</dt><dd>{product.status}</dd>
        </dl>
      </section>

      {product.current_approved_visual_revision ? (
        <section className="card">
          <div className="qr-section">
            <div className="stack" style={{ gap: 10 }}>
              <div className="eyebrow">PERMANENT PRODUCT QR</div>
              <h2>Production QR Code</h2>
              <p className="muted" style={{ margin: 0 }}>
                This QR always opens the current approved production reference for this part number.
                Future approved visual revisions will continue using the same QR code.
              </p>
              <div className="action-row" style={{ marginTop: 6 }}>
                <a
                  className="button secondary"
                  href={`/api/qr/${encodedPartNumber}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  Open QR Code
                </a>
                <Link
                  className="button secondary"
                  href={`/p/${encodedPartNumber}`}
                  target="_blank"
                >
                  Preview Public Production View
                </Link>
              </div>
            </div>
            <div className="qr-preview">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/api/qr/${encodedPartNumber}`}
                alt={`Permanent QR code for ${product.part_number}`}
              />
              <strong>{product.part_number}</strong>
              <span className="muted">Scan for approved visual reference</span>
            </div>
          </div>
        </section>
      ) : null}

      {query.updated ? (
        <div className="status success">
          Product details updated. No visual revision was created.
        </div>
      ) : null}

      {query.error ? <div className="status danger">{query.error}</div> : null}

      {canEditMetadata ? (
        <section className="card">
          <h2>Edit Product Details</h2>
          <p className="muted">
            Use this for corrections to product metadata. This does not create or submit a visual revision.
          </p>
          <form action={updateProductMetadata} className="search-form" style={{ marginTop: 18 }}>
            <input type="hidden" name="productId" value={product.id} />
            <label>
              Part Number
              <input className="input" name="partNumber" defaultValue={product.part_number} required />
            </label>
            <label>
              Description
              <input className="input" name="description" defaultValue={product.description} required />
            </label>
            <label>
              Current Engineering Revision
              <input
                className="input"
                name="engineeringRevision"
                defaultValue={product.current_engineering_revision ?? ""}
                required
              />
            </label>
            <label>
              Functional Work Instructions Part Number
              <input
                className="input"
                name="workInstruction"
                defaultValue={product.work_instruction_number ?? ""}
                placeholder="0008-xxxxx"
              />
            </label>
            <div className="note-box">
              <strong>AKT SPECIFICATION — Optional</strong>
              <div className="muted" style={{ marginTop: 6 }}>
                {aktSpecifications.length > 0
                  ? `Currently linked: ${aktSpecifications
                      .map((specification) => specification.documentNumber)
                      .join(", ")}`
                  : "No released AKT specification is currently linked to this product."}
              </div>
            </div>
            <label>
              AKT Specification Document Number
              <input
                className="input"
                name="aktDocumentNumber"
                placeholder="0190-xxxxx-xxx"
              />
            </label>
            <label>
              AKT Specification Title
              <input
                className="input"
                name="aktTitle"
                placeholder="Rev. X Specification"
              />
            </label>
            <label>
              AKT Specification PDF
              <input
                className="input"
                name="aktSpecificationFile"
                type="file"
                accept=".pdf,application/pdf"
              />
            </label>
            <p className="muted">
              To add an AKT Specification to this existing product, enter the document number and select the released PDF. PDF only, maximum 12 MB.
            </p>

            <div className="note-box">
              <strong>Eagle Tech Revision Control Notice — Optional</strong>
              <div className="muted" style={{ marginTop: 6 }}>
                {revisionControlNotices.length > 0
                  ? `Currently linked: ${revisionControlNotices
                      .map((notice) => notice.documentNumber)
                      .join(", ")}`
                  : "No released Revision Control Notice is currently linked to this product."}
              </div>
            </div>
            <label>
              Revision Control Notice Number
              <input
                className="input"
                name="revisionNoticeNumber"
                placeholder="RCN-xxxxx"
              />
            </label>
            <label>
              Revision Control Notice Title
              <input
                className="input"
                name="revisionNoticeTitle"
                placeholder="Revision Control Notice"
              />
            </label>
            <label>
              Revision Control Notice PDF
              <input
                className="input"
                name="revisionNoticeFile"
                type="file"
                accept=".pdf,application/pdf"
              />
            </label>
            <p className="muted">
              To add another released Revision Control Notice, enter its document number and select the PDF. PDF only, maximum 12 MB.
            </p>

            <div className="note-box">
              <strong>AKT Wiring Diagram — Optional</strong>
              <div className="muted" style={{ marginTop: 6 }}>
                {wiringDiagrams.some(
                  (diagram) =>
                    diagram.documentNumber === product.akt_wiring_diagram_part_number,
                )
                  ? "A released PDF is linked to this wiring diagram part number."
                  : product.akt_wiring_diagram_part_number
                    ? "Part number saved. No released PDF is linked yet."
                    : "No AKT wiring diagram part number is currently set."}
              </div>
            </div>
            <label>
              AKT Wiring Diagram Part Number
              <input
                className="input"
                name="wiringDiagramNumber"
                defaultValue={product.akt_wiring_diagram_part_number ?? ""}
                placeholder="0190-xxxxx-xxx"
              />
            </label>
            <label>
              AKT Wiring Diagram Title
              <input
                className="input"
                name="wiringDiagramTitle"
                placeholder="Wiring Diagram"
              />
            </label>
            <label>
              AKT Wiring Diagram PDF
              <input
                className="input"
                name="wiringDiagramFile"
                type="file"
                accept=".pdf,application/pdf"
              />
            </label>
            <p className="muted">
              You can save the part number now and upload the released PDF later. If uploading a PDF, it must be 12 MB or smaller.
            </p>
            <div className="note-box">
              <strong>Final Inspection PDF — Optional</strong>
              <div className="muted" style={{ marginTop: 6 }}>
                {product.final_inspection_part_number
                  ? "Final Inspection part number is saved. Upload the released PDF here if it is not linked yet."
                  : "Enter the Final Inspection part number and upload the released PDF if available."}
              </div>
            </div>
            <label>
              Final Inspection Part Number
              <input
                className="input"
                name="finalInspectionPartNumber"
                defaultValue={product.final_inspection_part_number ?? ""}
                placeholder="0010-xxxxx"
              />
            </label>
            <label>
              Final Inspection PDF
              <input
                className="input"
                name="finalInspectionFile"
                type="file"
                accept=".pdf,application/pdf"
              />
            </label>
            <p className="muted">
              You can keep the part number without a PDF, or upload the released Final Inspection PDF now. PDF only, maximum 12 MB.
            </p>
            <div className="note-box">
              <strong>Part-number corrections:</strong> changing the product part number also changes its public QR URL.
              Existing QR labels using the old number will need to be replaced unless an alias is added.
            </div>
            <button className="button" type="submit">
              Save Product Details
            </button>
          </form>
        </section>
      ) : null}

      <section className="card">
        <div className="toolbar">
          <div>
            <h2>Revision Workspace</h2>
            <p className="muted">Engineering authors revisions here. Quality controls approval.</p>
          </div>
          {canAuthor ? (
            <Link className="button" href={`/admin/products/${product.id}/revisions/new`}>
              Create Revision
            </Link>
          ) : null}
        </div>

        {product.revisions.length === 0 ? (
          <p className="muted">No visual-reference revisions have been created yet.</p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Revision</th>
                  <th>ECN</th>
                  <th>Status</th>
                  <th>Photos</th>
                  <th>Created</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {product.revisions.map((revision) => (
                  <tr key={revision.id}>
                    <td><strong>{revision.revision_code}</strong></td>
                    <td>{revision.ecn_number ?? "—"}</td>
                    <td><span className={statusClass(revision.status)}>{revision.status.replaceAll("_", " ")}</span></td>
                    <td>{revision.asset_count}</td>
                    <td>{new Date(revision.created_at).toLocaleDateString()}</td>
                    <td><Link href={`/admin/revisions/${revision.id}`}>Open</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div style={{ marginTop: 16 }}>
          <Link href={`/admin/products/${product.id}/history`}>View complete revision history →</Link>
        </div>
      </section>
    </main>
  );
}
