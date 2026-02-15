export type UpgradeTrigger = 
  | 'unlock_email' 
  | 'send_pitch' 
  | 'connect_gmail' 
  | 'launch_campaign' 
  | 'send_invoice' 
  | 'ai_credits'
  | 'export_contacts';

interface ModalContent {
  title: string;
  body: string;
  bullets: string[];
  cta: string;
  reassurance: string;
}

export const upgradeModalContent: Record<UpgradeTrigger, ModalContent> = {
  unlock_email: {
    title: "Unlock real decision-maker emails",
    body: "You are trying to access the exact people who hire creators.",
    bullets: [
      "Verified influencer and partnerships manager emails",
      "Direct contacts, not generic brand inboxes",
      "Brands actively working with creators"
    ],
    cta: "Upgrade to unlock emails",
    reassurance: "Cancel anytime. No contracts."
  },
  send_pitch: {
    title: "Send pitches that actually get replies",
    body: "Sending pitches is locked on the free plan.",
    bullets: [
      "Connect your Gmail securely",
      "Send up to 100 pitches per day",
      "Use AI-written pitches with automated follow-ups"
    ],
    cta: "Upgrade to start pitching",
    reassurance: "Built for creators landing paid deals."
  },
  connect_gmail: {
    title: "Send pitches that actually get replies",
    body: "Sending pitches is locked on the free plan.",
    bullets: [
      "Connect your Gmail securely",
      "Send up to 100 pitches per day",
      "Use AI-written pitches with automated follow-ups"
    ],
    cta: "Upgrade to start pitching",
    reassurance: "Built for creators landing paid deals."
  },
  launch_campaign: {
    title: "Launch campaigns, not drafts",
    body: "You have created a campaign, but execution is locked.",
    bullets: [
      "Launch campaigns at scale",
      "Track replies and deal status",
      "Turn campaigns into paid partnerships"
    ],
    cta: "Upgrade to launch campaigns",
    reassurance: "You are already set up. Just unlock execution."
  },
  send_invoice: {
    title: "Get paid without chasing brands",
    body: "Invoicing is locked on the free plan.",
    bullets: [
      "Send professional invoices",
      "Track payment status",
      "Automate payment follow-ups"
    ],
    cta: "Upgrade to unlock invoicing",
    reassurance: "You keep 100 percent of what you earn."
  },
  ai_credits: {
    title: "You have used all free AI credits",
    body: "Your 10 free AI credits are used.",
    bullets: [
      "Unlimited AI pitch writing",
      "Rate calculator and negotiation guidance",
      "Campaign and content analysis"
    ],
    cta: "Upgrade for unlimited AI",
    reassurance: "Built for creators closing deals, not experimenting."
  },
  export_contacts: {
    title: "Export your brand contacts",
    body: "Exporting contacts is locked on the free plan.",
    bullets: [
      "Download your unlocked contacts as CSV",
      "Import to your CRM or email tools",
      "Keep records of all your brand connections"
    ],
    cta: "Upgrade to export contacts",
    reassurance: "Your data, your control."
  }
};
