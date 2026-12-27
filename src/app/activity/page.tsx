import { ListeningRoom } from "../prayers/listening-room";

export const metadata = { title: "استمع داخل ديسكورد", description: "مكتبة تلاوات بِيُسر داخل نشاط ديسكورد." };
export default function ActivityPage() {
  return <ListeningRoom activity />;
}