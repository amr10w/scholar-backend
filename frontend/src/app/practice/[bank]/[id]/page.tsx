import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  QuestionDetail,
  bankPath,
  getBankInfo,
  getBankSlugs,
  getNeighbours,
  getQuestion,
  getQuestions,
} from "@/src/features/practice";

type Params = Promise<{ bank: string; id: string }>;

// Every question of every bank is prerendered at build time; unknown ids 404.
export const dynamicParams = false;

export function generateStaticParams() {
  return getBankSlugs().flatMap((bank) => getQuestions(bank).map((q) => ({ bank, id: String(q.id) })));
}

export async function generateMetadata(props: { params: Params }): Promise<Metadata> {
  const { bank, id } = await props.params;
  const q = getQuestion(bank, Number(id));
  const info = getBankInfo(bank);
  if (!q || !info) return {};
  return {
    title: `NEXUS | #${q.id} ${q.title} · ${info.name} Practice`,
    description: q.problem.slice(0, 160),
  };
}

export default async function QuestionPage(props: { params: Params }) {
  const { bank, id } = await props.params;
  const question = getQuestion(bank, Number(id));
  const info = getBankInfo(bank);
  if (!question || !info) notFound();

  const { prev, next } = getNeighbours(bank, question.id);

  return (
    <QuestionDetail
      question={question}
      prev={prev && { id: prev.id, title: prev.title }}
      next={next && { id: next.id, title: next.title }}
      bank={bank}
      basePath={bankPath(bank)}
      bankName={info.name}
    />
  );
}
