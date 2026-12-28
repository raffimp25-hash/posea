import type { ReactNode } from 'react';
import { Camera } from 'lucide-react';

interface Props {
  title: string;
  body: string;
  children: ReactNode;
}

export function FlowEmpty({ title, body, children }: Props) {
  return (
    <div className="flow-empty clay">
      <span className="flow-empty-mark" aria-hidden="true">
        <Camera />
      </span>
      <h1>{title}</h1>
      <p>{body}</p>
      <div className="flow-empty-actions">{children}</div>
    </div>
  );
}
