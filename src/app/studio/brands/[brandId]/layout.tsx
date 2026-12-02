'use client';
import { useParams } from 'next/navigation';
import type { ReactNode } from 'react';
import { BrandWorkspace } from '@/components/studio/BrandWorkspace';

export default function BrandLayout({ children }: { children: ReactNode }) {
  const { brandId } = useParams<{ brandId: string }>();
  return <BrandWorkspace brandId={brandId}>{children}</BrandWorkspace>;
}
