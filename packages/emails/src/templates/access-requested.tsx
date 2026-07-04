import { Button, Heading, Section, Text } from 'react-email';
import { EmailLayout } from '../components/layout';
import { PRODUCT_NAME } from '../utils/theme';

type AccessRequestedEmailProps = {
  projectName: string;
  projectEmoji: string | null;
  requesterEmail: string;
  manageUrl: string;
};

export const AccessRequestedEmail = ({
  projectName,
  projectEmoji,
  requesterEmail,
  manageUrl,
}: AccessRequestedEmailProps) => (
  <EmailLayout
    preview={`${requesterEmail} requested access to ${projectName} on ${PRODUCT_NAME}`}
    footer={`You're receiving this email because you own this site on ${PRODUCT_NAME}. If you don't recognize this request, you can safely ignore it.`}
  >
    <Heading as="h1" className="text-ink m-0 mb-4 text-[26px] leading-tight font-semibold">
      {projectEmoji ? `${projectEmoji} ${projectName}` : projectName}
    </Heading>
    <Text className="text-ink m-0 mb-6 text-[15px] leading-6">
      {requesterEmail} has requested access to this site on {PRODUCT_NAME}.
    </Text>

    <Section className="mb-6">
      <Button
        href={manageUrl}
        className="bg-brand inline-block rounded-lg px-5 py-3 text-[14px] leading-5 font-semibold text-white no-underline"
      >
        Review request
      </Button>
    </Section>

    <Text className="text-muted m-0 text-[13px] leading-5">
      Approve or reject this request from your requests page. Approving lets them view the site with
      that email address.
    </Text>
  </EmailLayout>
);

AccessRequestedEmail.PreviewProps = {
  projectName: 'Marketing Site',
  projectEmoji: '🌿',
  requesterEmail: 'teammate@example.com',
  manageUrl: 'https://app.hostleaf.cloud/requests?project=abc123',
} satisfies AccessRequestedEmailProps;

export default AccessRequestedEmail;
