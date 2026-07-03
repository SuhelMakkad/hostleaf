import { type ReactNode } from 'react';
import { Body, Container, Head, Hr, Html, Preview, Section, Tailwind, Text } from 'react-email';
import { PRODUCT_NAME, emailTheme } from '../utils/theme';

type EmailLayoutProps = {
  preview: string;
  // Why the recipient got this email — required so every template states it.
  footer: string;
  children: ReactNode;
};

export const EmailLayout = ({ preview, footer, children }: EmailLayoutProps) => (
  <Html>
    <Head />
    <Tailwind config={emailTheme}>
      <Preview>{preview}</Preview>
      <Body className="bg-surface m-0 py-10 font-sans">
        <Container className="border-line mx-auto max-w-[560px] rounded-2xl border border-solid bg-white">
          <Section className="px-10 pt-10 pb-6">
            <Text className="text-ink m-0 text-[15px] font-semibold tracking-tight">
              {PRODUCT_NAME}
            </Text>
          </Section>
          <Section className="px-10 pb-10">{children}</Section>
          <Hr className="border-line m-0" />
          <Section className="px-10 py-6">
            <Text className="text-muted m-0 text-[12px] leading-5">{footer}</Text>
          </Section>
        </Container>
      </Body>
    </Tailwind>
  </Html>
);
