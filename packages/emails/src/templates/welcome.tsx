import { Button, Heading, Section, Text } from 'react-email';
import { EmailLayout } from '../components/layout';
import { PRODUCT_NAME } from '../utils/theme';

type WelcomeEmailProps = {
  recipientName: string;
  dashboardUrl: string;
};

export const WelcomeEmail = ({ recipientName, dashboardUrl }: WelcomeEmailProps) => (
  <EmailLayout
    preview={`Welcome to ${PRODUCT_NAME}, ${recipientName}`}
    footer={`You're receiving this one-time email because an account was created on ${PRODUCT_NAME} with this address. If that wasn't you, you can safely ignore this message.`}
  >
    <Heading as="h1" className="text-ink m-0 mb-4 text-[26px] leading-tight font-semibold">
      Welcome to {PRODUCT_NAME}
    </Heading>
    <Text className="text-ink m-0 mb-6 text-[15px] leading-6">
      Hi {recipientName}, glad to have you. {PRODUCT_NAME} turns any folder of static files into a
      live, shareable site in seconds — no build pipeline, no config.
    </Text>

    <Section className="mb-8">
      <Text className="text-ink m-0 mb-3 text-[14px] leading-6">
        <span className="font-semibold">1. Publish your first site.</span> Drop a folder or a single
        file and get a live URL on your own subdomain in seconds.
      </Text>
      <Text className="text-ink m-0 mb-3 text-[14px] leading-6">
        <span className="font-semibold">2. Control who sees it.</span> Keep sites public, lock them
        to just you, or invite specific people by email.
      </Text>
      <Text className="text-ink m-0 text-[14px] leading-6">
        <span className="font-semibold">3. Connect your AI agent.</span> Add {PRODUCT_NAME} to
        Claude, Cursor, or any MCP-capable agent and let it publish sites for you.
      </Text>
    </Section>

    <Section>
      <Button
        href={dashboardUrl}
        className="bg-brand inline-block rounded-lg px-5 py-3 text-[14px] leading-5 font-semibold text-white no-underline"
      >
        Open your dashboard
      </Button>
    </Section>
  </EmailLayout>
);

WelcomeEmail.PreviewProps = {
  recipientName: 'Suhel',
  dashboardUrl: 'https://hostleaf.cloud/projects',
} satisfies WelcomeEmailProps;

export default WelcomeEmail;
