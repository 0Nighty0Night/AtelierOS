'use client';

import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { splitSkillBlocks, parseReviewBody } from '@/lib/markdown';
import { SkillBars } from '@/components/skill-bars';
import { ReviewCard } from '@/components/review-card';

export function MarkdownContent({ content }: { content: string }) {
  const blocks = splitSkillBlocks(content);

  if (blocks.length === 1 && blocks[0].type === 'md') {
    return (
      <ReactMarkdown remarkPlugins={[remarkGfm]}>
        {blocks[0].body}
      </ReactMarkdown>
    );
  }

  return (
    <>
      {blocks.map((block, i) => {
        if (block.type === 'md') {
          return (
            <ReactMarkdown key={i} remarkPlugins={[remarkGfm]}>
              {block.body}
            </ReactMarkdown>
          );
        }
        if (block.type === 'review') {
          const parsed = parseReviewBody(block.body);
          return <ReviewCard key={i} review={parsed} />;
        }
        return <SkillBars key={i} raw={block.body} />;
      })}
    </>
  );
}
