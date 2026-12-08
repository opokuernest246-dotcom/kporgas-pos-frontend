import { SalesList } from "../../components/SalesList";
import { PageHeader } from "../../components/ui";

export function SalesPage() {
  return (<div><PageHeader title="Sales" /><SalesList manager /></div>);
}
