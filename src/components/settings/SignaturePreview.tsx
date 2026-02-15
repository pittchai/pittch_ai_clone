import { Instagram, Youtube, Linkedin } from "lucide-react";
import { SiFacebook, SiTiktok, SiX } from "@icons-pack/react-simple-icons";

interface SignaturePreviewProps {
  imageUrl?: string | null;
  fullName?: string;
  jobTitle?: string;
  company?: string;
  phone?: string;
  email?: string;
  website?: string;
  instagram?: string;
  tiktok?: string;
  youtube?: string;
  facebook?: string;
  linkedin?: string;
  twitter?: string;
  hideLabel?: boolean;
}

export function SignaturePreview({
  imageUrl,
  fullName = "Your Name",
  jobTitle,
  company,
  phone,
  email,
  website,
  instagram,
  tiktok,
  youtube,
  facebook,
  linkedin,
  twitter,
  hideLabel = false,
}: SignaturePreviewProps) {
  const hasSocials = instagram || tiktok || youtube || facebook || linkedin || twitter;
  const hasContactInfo = phone || email || website;

  return (
    <div className="bg-white border rounded-lg p-6 shadow-sm">
      {!hideLabel && (
        <p className="text-xs text-muted-foreground mb-3 uppercase tracking-wide">Preview</p>
      )}
      <div className="flex items-start gap-4">
        {/* Profile Image */}
        <div className="flex-shrink-0">
          <div className="w-20 h-20 rounded-full border-4 border-primary overflow-hidden bg-muted flex items-center justify-center">
            {imageUrl ? (
              <img src={imageUrl} alt={fullName} className="w-full h-full object-cover object-center" />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-2xl font-semibold text-muted-foreground">
                {fullName?.charAt(0) || "?"}
              </div>
            )}
          </div>
        </div>

        {/* Info Section */}
        <div className="flex flex-col min-w-0 flex-1">
          {/* Name - align with top of profile picture */}
          <h3 className="text-lg font-semibold text-primary leading-tight mt-0 pt-0">{fullName || "Your Name"}</h3>

          {/* Job Title & Company */}
          {(jobTitle || company) && (
            <p className="text-sm text-foreground mt-0.5 -mb-0.5">
              {jobTitle}
              {jobTitle && company && ", "}
              {company && <strong>{company}</strong>}
            </p>
          )}

          {/* Contact Info */}
          {hasContactInfo && (
            <div className="flex flex-col gap-0.5 text-xs text-muted-foreground">
              {/* Phone and Email on same line */}
              {(phone || email) && (
                <div className="flex flex-wrap gap-x-4">
                  {phone && (
                    <span className="flex items-center gap-1">
                      <span className="font-medium">P:</span> {phone}
                    </span>
                  )}
                  {email && (
                    <span className="flex items-center gap-1">
                      <span className="font-medium">E:</span> {email}
                    </span>
                  )}
                </div>
              )}
              {/* Website on its own line */}
              {website && (
                <div className="flex items-center gap-1">
                  <span className="font-medium">W:</span>
                  <a
                    href={website.startsWith("http") ? website : `https://${website}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary hover:underline"
                  >
                    {website.replace(/^https?:\/\//, "")}
                  </a>
                </div>
              )}
            </div>
          )}

          {/* Social Media Icons */}
          {hasSocials && (
            <div className="flex gap-2 mt-1.5">
              {instagram && (
                <a
                  href={instagram.startsWith("http") ? instagram : `https://instagram.com/${instagram}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-muted-foreground hover:text-primary transition-colors"
                  title="Instagram"
                >
                  <Instagram className="h-4 w-4" />
                </a>
              )}
              {tiktok && (
                <a
                  href={tiktok.startsWith("http") ? tiktok : `https://tiktok.com/@${tiktok}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-muted-foreground hover:text-primary transition-colors"
                  title="TikTok"
                >
                  <SiTiktok className="h-4 w-4" />
                </a>
              )}
              {youtube && (
                <a
                  href={youtube.startsWith("http") ? youtube : `https://youtube.com/@${youtube}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-muted-foreground hover:text-primary transition-colors"
                  title="YouTube"
                >
                  <Youtube className="h-4 w-4" />
                </a>
              )}
              {facebook && (
                <a
                  href={facebook.startsWith("http") ? facebook : `https://facebook.com/${facebook}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-muted-foreground hover:text-primary transition-colors"
                  title="Facebook"
                >
                  <SiFacebook className="h-4 w-4" />
                </a>
              )}
              {linkedin && (
                <a
                  href={linkedin.startsWith("http") ? linkedin : `https://linkedin.com/in/${linkedin}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-muted-foreground hover:text-primary transition-colors"
                  title="LinkedIn"
                >
                  <Linkedin className="h-4 w-4" />
                </a>
              )}
              {twitter && (
                <a
                  href={twitter.startsWith("http") ? twitter : `https://x.com/${twitter}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-muted-foreground hover:text-primary transition-colors"
                  title="X (Twitter)"
                >
                  <SiX className="h-4 w-4" />
                </a>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// Generate HTML signature for email clients
export function generateSignatureHtml(props: SignaturePreviewProps): string {
  const {
    imageUrl,
    fullName = "Your Name",
    jobTitle,
    company,
    phone,
    email,
    website,
    instagram,
    tiktok,
    youtube,
    facebook,
    linkedin,
    twitter,
  } = props;

  const primaryColor = "#22c55e"; // green-500

  const socialIcons: { url: string; icon: string; title: string }[] = [];

  if (instagram) {
    socialIcons.push({
      url: instagram.startsWith("http") ? instagram : `https://instagram.com/${instagram}`,
      icon: "https://cdn-icons-png.flaticon.com/24/174/174855.png",
      title: "Instagram",
    });
  }
  if (tiktok) {
    socialIcons.push({
      url: tiktok.startsWith("http") ? tiktok : `https://tiktok.com/@${tiktok}`,
      icon: "https://cdn-icons-png.flaticon.com/24/3046/3046121.png",
      title: "TikTok",
    });
  }
  if (youtube) {
    socialIcons.push({
      url: youtube.startsWith("http") ? youtube : `https://youtube.com/@${youtube}`,
      icon: "https://cdn-icons-png.flaticon.com/24/174/174883.png",
      title: "YouTube",
    });
  }
  if (facebook) {
    socialIcons.push({
      url: facebook.startsWith("http") ? facebook : `https://facebook.com/${facebook}`,
      icon: "https://cdn-icons-png.flaticon.com/24/174/174848.png",
      title: "Facebook",
    });
  }
  if (linkedin) {
    socialIcons.push({
      url: linkedin.startsWith("http") ? linkedin : `https://linkedin.com/in/${linkedin}`,
      icon: "https://cdn-icons-png.flaticon.com/24/174/174857.png",
      title: "LinkedIn",
    });
  }
  if (twitter) {
    socialIcons.push({
      url: twitter.startsWith("http") ? twitter : `https://x.com/${twitter}`,
      icon: "https://cdn-icons-png.flaticon.com/24/5968/5968958.png",
      title: "X",
    });
  }

  // Build phone/email line
  const phoneEmailParts: string[] = [];
  if (phone) phoneEmailParts.push(`<span style="color: #6b7280;"><strong>P:</strong> ${phone}</span>`);
  if (email) phoneEmailParts.push(`<span style="color: #6b7280;"><strong>E:</strong> ${email}</span>`);

  // Build website line separately
  let websiteHtml = "";
  if (website) {
    const cleanUrl = website.replace(/^https?:\/\//, "");
    const fullUrl = website.startsWith("http") ? website : `https://${website}`;
    websiteHtml = `<span style="color: #6b7280;"><strong>W:</strong> <a href="${fullUrl}" target="_blank" rel="noopener noreferrer" style="color: ${primaryColor}; text-decoration: none;">${cleanUrl}</a></span>`;
  }

  return `
<table cellpadding="0" cellspacing="0" border="0" style="font-family: Arial, sans-serif;">
  <tr>
    <td style="vertical-align: top; padding-right: 16px;">
      ${
        imageUrl
          ? `
      <img src="${imageUrl}" alt="${fullName}" width="80" height="80" style="border-radius: 50%; border: 4px solid ${primaryColor}; object-fit: cover; object-position: center;" />
      `
          : `
      <div style="width: 80px; height: 80px; border-radius: 50%; border: 4px solid ${primaryColor}; background-color: #f3f4f6; display: flex; align-items: center; justify-content: center; font-size: 24px; font-weight: 600; color: #9ca3af;">
        ${fullName?.charAt(0) || "?"}
      </div>
      `
      }
    </td>
    <td style="vertical-align: top;">
      <p style="margin: 0 0 2px 0; font-size: 18px; font-weight: 600; color: ${primaryColor};">${fullName}</p>
      ${
        jobTitle || company
          ? `
      <p style="margin: 0 0 0px 0; font-size: 14px; color: #374151;">
        ${jobTitle || ""}${jobTitle && company ? ", " : ""}${company ? `<strong>${company}</strong>` : ""}
      </p>
      `
          : ""
      }
      ${
        phoneEmailParts.length > 0
          ? `
      <p style="margin: 0 0 2px 0; font-size: 12px;">
        ${phoneEmailParts.join(" &nbsp;&nbsp;&nbsp;&nbsp; ")}
      </p>
      `
          : ""
      }
      ${
        websiteHtml
          ? `
      <p style="margin: 0 0 8px 0; font-size: 12px;">
        ${websiteHtml}
      </p>
      `
          : ""
      }
      ${
        socialIcons.length > 0
          ? `
      <p style="margin: 0;">
        ${socialIcons.map((s) => `<a href="${s.url}" target="_blank" rel="noopener noreferrer" title="${s.title}" style="display: inline-block; margin-right: 8px;"><img src="${s.icon}" alt="${s.title}" width="20" height="20" style="vertical-align: middle;" /></a>`).join("")}
      </p>
      `
          : ""
      }
    </td>
  </tr>
</table>
  `.trim();
}
