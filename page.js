import PageShell from '@/components/store/PageShell';
import ContactForm from '@/components/store/ContactForm';
import ContactDetails from '@/components/store/ContactDetails';
import { getPublicSettings } from '@/lib/settings';

export const metadata = { title: 'Contact' };
export default async function Contact() {
  const { store } = await getPublicSettings();
  return (
    <PageShell title="Talk to us.">
      <p>Send us a message.</p>
      <ContactForm />
      <ContactDetails store={store} />
    </PageShell>
  );
}
