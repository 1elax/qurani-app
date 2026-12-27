import { notFound } from "next/navigation";
import { ListeningRoom } from "../../prayers/listening-room";
import { readerById } from "../../../lib/recitations";

export default async function ActivityReaderPage({ params }: { params: Promise<{ reader: string }> }) {
  const reader = readerById((await params).reader);
  if (!reader) notFound();
  return <ListeningRoom key={reader.id} activity reader={reader} />;
}