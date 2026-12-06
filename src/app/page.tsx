import { NovaEngine } from "@/components/nova/engine";
import { Chapters } from "@/components/nova/chapters";
import { Smooth, Loader, Nav, Finale } from "@/components/nova/chrome";

export default function Page() {
  return (
    <main>
      <Loader />
      <Smooth />
      <Nav />
      <NovaEngine />
      <Chapters />
      <Finale />
    </main>
  );
}
