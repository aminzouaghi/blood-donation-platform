import type { FC, ReactNode } from 'react';
import { createPortal } from 'react-dom';

export interface ModalPortalProps {
  children: ReactNode;
}

export const ModalPortal: FC<ModalPortalProps> = ({ children }) => {
  if (typeof document === 'undefined') return null;
  return createPortal(children, document.body);
};
