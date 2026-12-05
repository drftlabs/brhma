import CustomerProfile from '@/components/admin/CustomerProfile';
export default async function Page({ params }) { return <CustomerProfile id={(await params).id} />; }
