import { notFound } from "next/navigation";
import { readerById, READERS } from "../../../lib/recitations";
import { ListeningRoom } from "../listening-room";

type Props = { params: Promise<{ reader: string }> };

export function generateStaticParams() {
  return READERS.map(({ id }) => ({ reader: id }));
}

export async function generateMetadata({ params }: Props) {
  const reader = readerById((await params).reader);
  return { title: reader?.name ?? "التلاوات" };
}

export default async function ReaderPage({ params }: Props) {
  const reader = readerById((await params).reader);
  if (!reader) notFound();
  return <ListeningRoom reader={reader} />;
}
