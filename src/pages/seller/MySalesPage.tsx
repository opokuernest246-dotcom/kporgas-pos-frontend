import { SalesList } from "../../components/SalesList";

export function MySalesPage() {
  return (<div><h1 className="text-2xl font-semibold">My sales</h1><SalesList manager={false} /></div>);
}
