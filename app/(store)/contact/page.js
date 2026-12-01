import PageShell from '@/components/store/PageShell';
import ContactForm from '@/components/store/ContactForm';
import { getPublicSettings } from '@/lib/settings';

export const metadata = { title: 'Contact' };
export default async function Contact() {
  const { store } = await getPublicSettings();
  return (
    <PageShell title="Talk to us.">
      <p>Customer care: {store.contact_email}, {store.contact_phone}</p>
      <ContactForm />
      <div className="s-card">
        <p><b>Grievance Officer</b></p>
        <p>{store.grievance_name}<br />{store.grievance_email}, {store.grievance_phone}<br />{store.legal_name}, {store.address}</p>
        <p>National Consumer Helpline: 1915</p>
      </div>
    </PageShell>
  );
}
