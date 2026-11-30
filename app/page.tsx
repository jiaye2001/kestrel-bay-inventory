// Dana's Monday screen. DRAFT: reads hand-typed numbers from draft-data.ts.
import MondayScreen from "./monday-screen";
import { asOf, orderNow, lateShipment, stuck } from "./draft-data";

export default function Home() {
  return (
    <MondayScreen
      today={asOf.today}
      stockDate={asOf.stockDate}
      orderNow={orderNow}
      lateShipment={lateShipment}
      stuck={stuck}
    />
  );
}
