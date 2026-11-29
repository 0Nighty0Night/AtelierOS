'use client';

import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { splitSkillBlocks } from '@/lib/markdown';
import { SkillBars } from '@/components/skill-bars';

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
      {blocks.map((block, i) =>
        block.type === 'skill' ? (
          <SkillBars key={i} raw={block.body} />
        ) : (
          <ReactMarkdown key={i} remarkPlugins={[remarkGfm]}>
            {block.body}
          </ReactMarkdown>
        )
      )}
    </>
  );
}
