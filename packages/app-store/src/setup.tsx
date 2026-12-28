import { BasicAppSetup } from "@hacado/types/apps";

// Import all setup components
import { AutomaticAiDiscoveryAppSetup } from "./apps/automatic-ai-discovery/setup";
import { AutomaticStructuredDataAppSetup } from "./apps/automatic-structured-data/setup";
import { BlogAppSetup } from "./apps/blog/setup";
import { CaldavAppSetup } from "./apps/caldav/setup";
import { CalendarWriterAppSetup } from "./apps/calendar-writer/setup";
import { CarddavAppSetup } from "./apps/carddav/setup";
import { GoogleAnalyticsAppSetup } from "./apps/google-analytics/setup";
import { GoogleBusinessProfileAppSetup } from "./apps/google-business-profile/setup";
import { GoogleAppSetup } from "./apps/google-calendar/setup";
import { IcsAppSetup } from "./apps/ics/setup";
import { InstagramAppSetup } from "./apps/instagram/setup";
import { MyCabinetAppSetup } from "./apps/my-cabinet/setup";
import { OutlookAppSetup } from "./apps/outlook/setup";
import { PaymentLinksAppSetup } from "./apps/payment-links/setup";
import { PaypalAppSetup } from "./apps/paypal/setup";
import { ResendAppSetup } from "./apps/resend/setup";
import { SmartScheduleAppSetup } from "./apps/smart-schedule/setup";
import { SmtpAppSetup } from "./apps/smtp/setup";
import { SquareAppSetup } from "./apps/square/setup";
import { StripeAppSetup } from "./apps/stripe/setup";
import { TextBeltAppSetup } from "./apps/text-belt/setup";
import { TextMessageAutoReplyAppSetup } from "./apps/text-message-auto-reply/setup";
import { TextMessageForwardingAppSetup } from "./apps/text-message-forwarding/setup";
import { UrlBusyEventsAppSetup } from "./apps/url-busy-events/setup";
import { UrlScheduleProviderAppSetup } from "./apps/url-schedule-provider/setup";
import { WebhooksAppSetup } from "./apps/webhooks/setup";
import { ZoomAppSetup } from "./apps/zoom/setup";

// Import app name constants
import { AUTOMATIC_AI_DISCOVERY_APP_NAME } from "./apps/automatic-ai-discovery/const";
import { AUTOMATIC_STRUCTURED_DATA_APP_NAME } from "./apps/automatic-structured-data/const";
import { BLOG_APP_NAME } from "./apps/blog/const";
import { CALDAV_APP_NAME } from "./apps/caldav/const";
import { CALENDAR_WRITER_APP_NAME } from "./apps/calendar-writer/const";
import { CARDDAV_APP_NAME } from "./apps/carddav/const";
import { GOOGLE_ANALYTICS_APP_NAME } from "./apps/google-analytics/const";
import { GOOGLE_BUSINESS_PROFILE_APP_NAME } from "./apps/google-business-profile/const";
import { GOOGLE_CALENDAR_APP_NAME } from "./apps/google-calendar/const";
import { ICS_APP_NAME } from "./apps/ics/const";
import { INSTAGRAM_APP_NAME } from "./apps/instagram/const";
import { MY_CABINET_APP_NAME } from "./apps/my-cabinet/const";
import { OUTLOOK_APP_NAME } from "./apps/outlook/const";
import { PAYMENT_LINKS_APP_NAME } from "./apps/payment-links/const";
import { PAYPAL_APP_NAME } from "./apps/paypal/const";
import { RESEND_APP_NAME } from "./apps/resend/const";
import { SMART_SCHEDULE_APP_NAME } from "./apps/smart-schedule/const";
import { SMTP_APP_NAME } from "./apps/smtp/const";
import { SQUARE_APP_NAME } from "./apps/square/const";
import { STRIPE_APP_NAME } from "./apps/stripe/const";
import { TEXTBELT_APP_NAME } from "./apps/text-belt/const";
import { TEXT_MESSAGE_AUTO_REPLY_APP_NAME } from "./apps/text-message-auto-reply/const";
import { TEXT_MESSAGE_FORWARDING_APP_NAME } from "./apps/text-message-forwarding/const";
import { URL_BUSY_EVENTS_APP_NAME } from "./apps/url-busy-events/const";
import { URL_SCHEDULE_PROVIDER_APP_NAME } from "./apps/url-schedule-provider/const";
import { WEBHOOKS_APP_NAME } from "./apps/webhooks/const";
import { ZOOM_APP_NAME } from "./apps/zoom/const";

export const AppSetups: Record<string, BasicAppSetup> = {
  [CALDAV_APP_NAME]: (props) => <CaldavAppSetup {...props} />,
  [CARDDAV_APP_NAME]: (props) => <CarddavAppSetup {...props} />,
  [CALENDAR_WRITER_APP_NAME]: (props) => <CalendarWriterAppSetup {...props} />,
  [GOOGLE_CALENDAR_APP_NAME]: (props) => <GoogleAppSetup {...props} />,
  [GOOGLE_ANALYTICS_APP_NAME]: (props) => (
    <GoogleAnalyticsAppSetup {...props} />
  ),
  [GOOGLE_BUSINESS_PROFILE_APP_NAME]: (props) => (
    <GoogleBusinessProfileAppSetup {...props} />
  ),
  [ICS_APP_NAME]: (props) => <IcsAppSetup {...props} />,
  [OUTLOOK_APP_NAME]: (props) => <OutlookAppSetup {...props} />,
  [PAYPAL_APP_NAME]: (props) => <PaypalAppSetup {...props} />,
  [PAYMENT_LINKS_APP_NAME]: (props) => <PaymentLinksAppSetup {...props} />,
  [RESEND_APP_NAME]: (props) => <ResendAppSetup {...props} />,
  [SQUARE_APP_NAME]: (props) => <SquareAppSetup {...props} />,
  [STRIPE_APP_NAME]: (props) => <StripeAppSetup {...props} />,
  [SMART_SCHEDULE_APP_NAME]: (props) => <SmartScheduleAppSetup {...props} />,
  [SMTP_APP_NAME]: (props) => <SmtpAppSetup {...props} />,
  [TEXTBELT_APP_NAME]: (props) => <TextBeltAppSetup {...props} />,
  [TEXT_MESSAGE_AUTO_REPLY_APP_NAME]: (props) => (
    <TextMessageAutoReplyAppSetup {...props} />
  ),
  [TEXT_MESSAGE_FORWARDING_APP_NAME]: (props) => (
    <TextMessageForwardingAppSetup {...props} />
  ),
  [URL_BUSY_EVENTS_APP_NAME]: (props) => <UrlBusyEventsAppSetup {...props} />,
  [URL_SCHEDULE_PROVIDER_APP_NAME]: (props) => (
    <UrlScheduleProviderAppSetup {...props} />
  ),
  [BLOG_APP_NAME]: (props) => <BlogAppSetup {...props} />,
  [WEBHOOKS_APP_NAME]: (props) => <WebhooksAppSetup {...props} />,
  [ZOOM_APP_NAME]: (props) => <ZoomAppSetup {...props} />,
  [INSTAGRAM_APP_NAME]: (props) => <InstagramAppSetup {...props} />,
  [MY_CABINET_APP_NAME]: (props) => <MyCabinetAppSetup {...props} />,
  [AUTOMATIC_STRUCTURED_DATA_APP_NAME]: (props) => (
    <AutomaticStructuredDataAppSetup {...props} />
  ),
  [AUTOMATIC_AI_DISCOVERY_APP_NAME]: (props) => (
    <AutomaticAiDiscoveryAppSetup {...props} />
  ),
};
