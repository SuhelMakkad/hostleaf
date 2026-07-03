import { Button, Heading, Section, Text } from 'react-email';
import { EmailLayout } from '../components/layout';
import { PRODUCT_NAME } from '../utils/theme';

type ProjectSharedEmailProps = {
  projectName: string;
  projectEmoji: string | null;
  sharedByEmail: string;
  recipientEmail: string;
  siteUrl: string;
};

export const ProjectSharedEmail = ({
  projectName,
  projectEmoji,
  sharedByEmail,
  recipientEmail,
  siteUrl,
}: ProjectSharedEmailProps) => (
  <EmailLayout
    preview={`${sharedByEmail} shared ${projectName} with you on ${PRODUCT_NAME}`}
    footer={`You're receiving this email because ${sharedByEmail} gave this address access to a site on ${PRODUCT_NAME}. If you weren't expecting this, you can safely ignore it.`}
  >
    <Heading as="h1" className="text-ink m-0 mb-4 text-[26px] leading-tight font-semibold">
      {projectEmoji ? `${projectEmoji} ${projectName}` : projectName}
    </Heading>
    <Text className="text-ink m-0 mb-6 text-[15px] leading-6">
      {sharedByEmail} shared this site with you on {PRODUCT_NAME}.
    </Text>

    <Section className="mb-6">
      <Button
        href={siteUrl}
        className="bg-brand inline-block rounded-lg px-5 py-3 text-[14px] leading-5 font-semibold text-white no-underline"
      >
        View site
      </Button>
    </Section>

    <Text className="text-muted m-0 text-[13px] leading-5">
      You&apos;ll be asked to sign in with this email address ({recipientEmail}) to view the site.
    </Text>
  </EmailLayout>
);

ProjectSharedEmail.PreviewProps = {
  projectName: 'Marketing Site',
  projectEmoji: '🌿',
  sharedByEmail: 'suhel@hostleaf.cloud',
  recipientEmail: 'teammate@example.com',
  siteUrl: 'https://marketing.hostleaf.cloud',
} satisfies ProjectSharedEmailProps;

export default ProjectSharedEmail;
