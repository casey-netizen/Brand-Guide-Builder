'use client';
import { useParams } from 'next/navigation';
import { ClientGuidePage } from '@/components/guide/ClientGuidePage';

export default function GuidePage() {
  const { slug } = useParams<{ slug: string }>();
  return <ClientGuidePage slug={slug} />;
}
