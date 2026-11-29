'use client';

import { cn } from '@/lib/utils';
import { Undo2 } from 'lucide-react';
import { useEffect, useRef, useState, type FC, type ReactNode } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import useMeasure from 'react-use-measure';

export interface TimedUndoActionProps {
  initialSeconds?: number;
  deleteLabel?: string;
  undoLabel?: string;
  icon?: ReactNode;
  itemName: string;
  onConfirm: () => Promise<void>;
  onError: () => void;
}

export const TimedUndoAction: FC<TimedUndoActionProps> = ({
  initialSeconds = 10,
  deleteLabel = 'Remove',
  undoLabel = 'Undo',
  icon,
  itemName, onConfirm, onError,
}) => {
  const [isDeleting, setIsDeleting] = useState(false);
  const [countDown, setCountDown] = useState(initialSeconds);
  const [ref, bounds] = useMeasure({ offsetSize: true });
  const [committing, setCommitting] = useState(false);
  const [notice, setNotice] = useState('');
  const confirmRef = useRef(onConfirm);
  const errorRef = useRef(onError);
  confirmRef.current = onConfirm;
  errorRef.current = onError;

  const handleDelete = () => {
    if (committing) return;
    setNotice(isDeleting ? `Removal cancelled for ${itemName}.` : `${itemName} will be removed in ${initialSeconds} seconds. Press Undo to keep it. Leaving this page cancels removal.`);
    setIsDeleting((prev) => {
      const next = !prev;

      if (next) {
        setCountDown(initialSeconds);
      }

      return next;
    });
  };

  useEffect(() => {
    if (!isDeleting) return;

    let mounted = true;
    const deadline = Date.now() + initialSeconds * 1000;
    const interval = setInterval(() => setCountDown(Math.max(0, Math.ceil((deadline - Date.now()) / 1000))), 100);
    const timeout = setTimeout(async () => {
      clearInterval(interval);
      setCommitting(true);
      try { await confirmRef.current(); }
      catch { if (mounted) { errorRef.current(); setNotice(`Could not remove ${itemName}. Please try again.`); } }
      finally { if (mounted) { setCommitting(false); setIsDeleting(false); } }
    }, initialSeconds * 1000);
    const cancelOnLeave = () => { clearTimeout(timeout); clearInterval(interval); setIsDeleting(false); };
    window.addEventListener('pagehide', cancelOnLeave);

    return () => {
      clearInterval(interval);
      clearTimeout(timeout);
      mounted = false;
      window.removeEventListener('pagehide', cancelOnLeave);
    };
  }, [isDeleting, initialSeconds, itemName]);

  return (
    <div className="timed-undo-action inline-flex items-center font-sans">
      <span className="sr-only" role="status">{notice}</span>
      <div className="flex flex-col items-center justify-center will-change-transform">
        <MotionConfig
          reducedMotion="user"
          transition={{
            type: 'spring',
            stiffness: 250,
            damping: 22,
          }}
        >
          <motion.button
            type="button"
            disabled={committing}
            aria-label={committing ? `Removing ${itemName}` : isDeleting ? `Undo removal of ${itemName}` : `Remove ${itemName}`}
            className={cn(
              'timed-undo-button relative flex cursor-pointer items-center justify-start overflow-hidden rounded-full transition-colors duration-300',
              isDeleting && 'is-pending',
            )}
            animate={{
              width: bounds.width > 0 ? bounds.width : 'auto',
            }}
            onClick={handleDelete}
          >
            <div
              className={cn(
                'flex items-center justify-center gap-2 px-6 py-3',
                isDeleting && 'px-3',
              )}
              ref={ref}
            >
              <AnimatePresence mode="popLayout">
                {isDeleting && (
                  <motion.div
                    className="timed-undo-badge rounded-full p-2"
                    initial={{
                      opacity: 0,
                      filter: 'blur(2px)',
                    }}
                    animate={{
                      opacity: 1,
                      filter: 'blur(0px)',
                    }}
                    exit={{
                      opacity: 0,
                      filter: 'blur(2px)',
                    }}
                  >
                    {icon ?? <Undo2 className="size-5 text-white" />}
                  </motion.div>
                )}
              </AnimatePresence>

              <div className="flex items-center justify-center gap-2">
                <AnimatedText
                  text={committing ? 'Removing…' : isDeleting ? undoLabel : deleteLabel}
                  className={cn(
                    'z-10 text-sm',
                  )}
                />
              </div>

              <AnimatePresence mode="popLayout">
                {isDeleting && (
                  <motion.div
                    aria-hidden="true"
                    className="timed-undo-badge flex items-center justify-center rounded-full px-3 py-1 tabular-nums"
                    initial={{
                      opacity: 0,
                      filter: 'blur(2px)',
                    }}
                    animate={{
                      opacity: 1,
                      filter: 'blur(0px)',
                    }}
                    exit={{
                      opacity: 0,
                      filter: 'blur(2px)',
                    }}
                  >
                    <AnimatePresence mode="popLayout">
                      <motion.span
                        key={countDown}
                        className="text-lg"
                        initial={{
                          opacity: 0,
                          y: -20,
                          filter: 'blur(2px)',
                          scale: 0.5,
                        }}
                        animate={{
                          opacity: 1,
                          y: 0,
                          filter: 'blur(0px)',
                          scale: 1,
                        }}
                        exit={{
                          opacity: 0,
                          y: 20,
                          filter: 'blur(2px)',
                          scale: 0.5,
                        }}
                        transition={{
                          type: 'spring',
                          stiffness: 240,
                          damping: 20,
                          mass: 1,
                        }}
                      >
                        {countDown}
                      </motion.span>
                    </AnimatePresence>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.button>
        </MotionConfig>
      </div>
    </div>
  );
};

function AnimatedText({
  text,
  className,
  delayStep = 0.014,
}: {
  text: string;
  className?: string;
  delayStep?: number;
}) {
  const chars = text.split('');

  return (
    <span className={className} style={{ display: 'inline-flex' }}>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={text}
          style={{ display: 'inline-flex ', willChange: 'transform' }}
        >
          {chars.map((char, i) => (
            <motion.span
              key={i}
              initial={{
                y: 10,
                opacity: 0,
                scale: 0.5,
                filter: 'blur(2px)',
              }}
              animate={{
                y: 0,
                opacity: 1,
                scale: 1,
                filter: 'blur(0px)',
              }}
              exit={{
                y: -10,
                opacity: 0,
                scale: 0.5,
                filter: 'blur(2px)',
              }}
              transition={{
                type: 'spring',
                stiffness: 240,
                damping: 16,
                mass: 1.2,
                delay: i * delayStep,
              }}
              style={{
                display: 'inline-block',
                whiteSpace: char === ' ' ? 'pre' : undefined,
              }}
            >
              {char}
            </motion.span>
          ))}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

export default TimedUndoAction;

