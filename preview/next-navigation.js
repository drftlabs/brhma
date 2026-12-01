// Stands in for Next.js routing inside the single-file preview.
import { createContext, useContext } from 'react';
export const RouteContext = createContext('/');
export const usePathname = () => useContext(RouteContext);
export const useRouter = () => ({ refresh() {}, push() {} });
