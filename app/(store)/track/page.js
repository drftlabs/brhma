import PageShell from '@/components/store/PageShell';
import TrackForm from '@/components/store/TrackForm';

export const metadata = { title: 'Track order' };
export default function Track() { return <PageShell title="Track your order"><TrackForm /></PageShell>; }
