// Landing page style configuration for desktop and mobile
// Edit these values to customize text sizes independently for each platform

export const landingStyles = {
  desktop: {
    hero: {
      title: "text-9xl",
      titleAccent: "text-9xl",
      subtitle: "text-xl",
    },
    features: {
      cardTitle: "text-3xl",
      cardDescription: "text-base",
      sectionTitle: "text-5xl",
      sectionSubtitle: "text-lg",
      featureCardTitle: "text-lg",
      featureCardDesc: "text-sm",
    },
    pricing: {
      sectionTitle: "text-5xl",
      planTitle: "text-2xl",
      planDescription: "text-base",
      price: "text-4xl",
      features: "text-base",
    },
    cta: {
      title: "text-5xl",
      description: "text-lg",
      button: "text-lg",
    },
    footer: {
      newsletter: "text-3xl",
      email: "text-5xl",
    },
  },
  mobile: {
    hero: {
      title: "text-3xl",
      titleAccent: "text-6xl",
      subtitle: "text-base",
    },
    features: {
      cardTitle: "text-xl",
      cardDescription: "text-sm",
      sectionTitle: "text-2xl",
      sectionSubtitle: "text-base",
      featureCardTitle: "text-base",
      featureCardDesc: "text-xs",
    },
    pricing: {
      sectionTitle: "text-2xl",
      planTitle: "text-xl",
      planDescription: "text-sm",
      price: "text-3xl",
      features: "text-sm",
    },
    cta: {
      title: "text-2xl",
      description: "text-base",
      button: "text-base",
    },
    footer: {
      newsletter: "text-xl",
      email: "text-2xl",
    },
  },
} as const;

// Helper to get responsive classes (mobile first, then desktop override)
export function getResponsiveClass(
  mobileClass: string,
  desktopClass: string
): string {
  return `${mobileClass} md:${desktopClass}`;
}

// Pre-built responsive class getters
export const heroStyles = {
  title: getResponsiveClass(
    landingStyles.mobile.hero.title,
    landingStyles.desktop.hero.title
  ),
  titleAccent: getResponsiveClass(
    landingStyles.mobile.hero.titleAccent,
    landingStyles.desktop.hero.titleAccent
  ),
  subtitle: getResponsiveClass(
    landingStyles.mobile.hero.subtitle,
    landingStyles.desktop.hero.subtitle
  ),
};

export const featureStyles = {
  cardTitle: getResponsiveClass(
    landingStyles.mobile.features.cardTitle,
    landingStyles.desktop.features.cardTitle
  ),
  cardDescription: getResponsiveClass(
    landingStyles.mobile.features.cardDescription,
    landingStyles.desktop.features.cardDescription
  ),
  sectionTitle: getResponsiveClass(
    landingStyles.mobile.features.sectionTitle,
    landingStyles.desktop.features.sectionTitle
  ),
  sectionSubtitle: getResponsiveClass(
    landingStyles.mobile.features.sectionSubtitle,
    landingStyles.desktop.features.sectionSubtitle
  ),
  featureCardTitle: getResponsiveClass(
    landingStyles.mobile.features.featureCardTitle,
    landingStyles.desktop.features.featureCardTitle
  ),
  featureCardDesc: getResponsiveClass(
    landingStyles.mobile.features.featureCardDesc,
    landingStyles.desktop.features.featureCardDesc
  ),
};

export const pricingStyles = {
  sectionTitle: getResponsiveClass(
    landingStyles.mobile.pricing.sectionTitle,
    landingStyles.desktop.pricing.sectionTitle
  ),
  planTitle: getResponsiveClass(
    landingStyles.mobile.pricing.planTitle,
    landingStyles.desktop.pricing.planTitle
  ),
  planDescription: getResponsiveClass(
    landingStyles.mobile.pricing.planDescription,
    landingStyles.desktop.pricing.planDescription
  ),
  price: getResponsiveClass(
    landingStyles.mobile.pricing.price,
    landingStyles.desktop.pricing.price
  ),
  features: getResponsiveClass(
    landingStyles.mobile.pricing.features,
    landingStyles.desktop.pricing.features
  ),
};

export const ctaStyles = {
  title: getResponsiveClass(
    landingStyles.mobile.cta.title,
    landingStyles.desktop.cta.title
  ),
  description: getResponsiveClass(
    landingStyles.mobile.cta.description,
    landingStyles.desktop.cta.description
  ),
  button: getResponsiveClass(
    landingStyles.mobile.cta.button,
    landingStyles.desktop.cta.button
  ),
};

export const footerStyles = {
  newsletter: getResponsiveClass(
    landingStyles.mobile.footer.newsletter,
    landingStyles.desktop.footer.newsletter
  ),
  email: getResponsiveClass(
    landingStyles.mobile.footer.email,
    landingStyles.desktop.footer.email
  ),
};
