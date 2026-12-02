// Company details under the message box. A detail appears only after it is filled in Admin > Settings.
const filled = (v) => Boolean(v) && !String(v).startsWith('[');
const lines = (...values) => values.filter(filled).map((v) => <span key={v}>{v}<br /></span>);

export default function ContactDetails({ store: s }) {
  const care = [s.contact_email, s.contact_phone].some(filled);
  const officer = [s.grievance_name, s.grievance_email, s.grievance_phone].some(filled);
  return (
    <div className="s-card">
      <p><b>{s.legal_name}</b><br />{lines(s.address)}{filled(s.gst_number) && <>GSTIN {s.gst_number}</>}</p>
      {care && <p><b>Customer care</b><br />{lines(s.contact_email, s.contact_phone)}</p>}
      {officer && <p><b>Grievance Officer</b><br />{lines(s.grievance_name, s.grievance_email, s.grievance_phone)}</p>}
      <p>National Consumer Helpline: 1915</p>
    </div>
  );
}
