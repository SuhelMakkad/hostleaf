'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@workspace/ui/components/button';
import { Field, FieldLabel } from '@workspace/ui/components/field';
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from '@workspace/ui/components/popover';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@workspace/ui/components/select';
import { Textarea } from '@workspace/ui/components/textarea';
import { MessageSquare } from 'lucide-react';
import { toast } from 'sonner';
import { useState } from 'react';
import { useTRPC } from '@/components/providers/trpc';
import { trackFeedbackSubmitted } from '@/lib/analytics';

// Mirrors FEEDBACK_TYPES in the DB schema; kept local so the client bundle
// doesn't pull in the server schema module.
type FeedbackType = 'bug' | 'idea' | 'other';

const MAX_MESSAGE_LENGTH = 4000;

/** Header "Send feedback" popover: pick a type, write a message, submit. */
export function FeedbackPopover({ className }: { className?: string }) {
  const queryClient = useQueryClient();
  const trpc = useTRPC();
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<FeedbackType>('idea');
  const [message, setMessage] = useState('');

  const reset = () => {
    setType('idea');
    setMessage('');
  };

  const create = useMutation(
    trpc.feedback.create.mutationOptions({
      onSuccess: (_data, variables) => {
        toast.success('Thanks for the feedback!');
        trackFeedbackSubmitted(variables.type);
        setOpen(false);
        reset();
      },
      onError: (error) => toast.error(error.message),
      onSettled: () => queryClient.invalidateQueries(trpc.admin.listFeedback.queryFilter()),
    })
  );

  const trimmed = message.trim();
  const canSubmit = trimmed.length > 0 && !create.isPending;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    create.mutate({ type, message: trimmed });
  };

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) reset();
      }}
    >
      <PopoverTrigger
        render={
          <Button variant="ghost" size="icon" className={className}>
            <MessageSquare />
            <span className="sr-only">Send feedback</span>
          </Button>
        }
      />
      <PopoverContent align="end" className="w-80">
        <PopoverHeader>
          <PopoverTitle>Send feedback</PopoverTitle>
          <PopoverDescription>
            Tell us about a bug, share an idea, or anything else.
          </PopoverDescription>
        </PopoverHeader>

        <form className="flex flex-col gap-3" onSubmit={submit}>
          <Field>
            <FieldLabel htmlFor="feedback-type">Type</FieldLabel>
            <Select value={type} onValueChange={(v) => setType(v as FeedbackType)}>
              <SelectTrigger id="feedback-type" className="w-full">
                <SelectValue className="capitalize" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="bug">Bug</SelectItem>
                <SelectItem value="idea">Idea</SelectItem>
                <SelectItem value="other">Other</SelectItem>
              </SelectContent>
            </Select>
          </Field>

          <Field>
            <FieldLabel htmlFor="feedback-message">Message</FieldLabel>
            <Textarea
              id="feedback-message"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="What's on your mind?"
              maxLength={MAX_MESSAGE_LENGTH}
              rows={4}
              autoFocus
            />
          </Field>

          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setOpen(false)}
              disabled={create.isPending}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={!canSubmit}>
              {create.isPending ? 'Sending…' : 'Send'}
            </Button>
          </div>
        </form>
      </PopoverContent>
    </Popover>
  );
}
