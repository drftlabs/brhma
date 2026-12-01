import OrderDetail from '@/components/admin/OrderDetail';

export default async function Page({ params }) { return <OrderDetail id={(await params).id} />; }
