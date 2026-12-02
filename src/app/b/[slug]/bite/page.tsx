'use client';
import { useParams } from 'next/navigation';
import { ClientGuidePage } from '@/components/guide/ClientGuidePage';

export default function BiteGuidePage() {
  const { slug } = useParams<{ slug: string }>();
  return <ClientGuidePage slug={slug} kind="bite" />;
}
