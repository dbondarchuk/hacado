import { EditorDocumentBlocksDictionary } from "@hacado/builder/types";
import {
  WaitlistBlocksDefaultMetadata,
  WaitlistEditorsDefinition,
} from "./schema.definition";

import { CalendarClock, CalendarFold } from "lucide-react";

import {
  WaitlistBlocksAllowedInFooter,
  WaitlistBlocksSchema,
} from "./block-schemas";
import { BookingWithWaitlistConfiguration as ModernBookingWithWaitlistConfiguration } from "./modern/booking-with-waitlist/configuration";
import { BookingWithWaitlistEditor as ModernBookingWithWaitlistEditor } from "./modern/booking-with-waitlist/editor";

import { BookingWithWaitlistToolbar as ModernBookingWithWaitlistToolbar } from "./modern/booking-with-waitlist/toolbar";
import { WaitlistConfiguration as ModernWaitlistConfiguration } from "./modern/waitlist/configuration";
import { WaitlistEditor as ModernWaitlistEditor } from "./modern/waitlist/editor";

import { WaitlistToolbar as ModernWaitlistToolbar } from "./modern/waitlist/toolbar";
import { BookingWithWaitlistConfiguration as SimpleBookingWithWaitlistConfiguration } from "./simple/booking-with-waitlist/configuration";
import { BookingWithWaitlistEditor as SimpleBookingWithWaitlistEditor } from "./simple/booking-with-waitlist/editor";

import { BookingWithWaitlistToolbar as SimpleBookingWithWaitlistToolbar } from "./simple/booking-with-waitlist/toolbar";
import { WaitlistConfiguration as SimpleWaitlistConfiguration } from "./simple/waitlist/configuration";
import { WaitlistEditor as SimpleWaitlistEditor } from "./simple/waitlist/editor";

import { WaitlistToolbar as SimpleWaitlistToolbar } from "./simple/waitlist/toolbar";

export { WaitlistBlocksAllowedInFooter, WaitlistBlocksSchema };

export const WaitlistEditors: EditorDocumentBlocksDictionary<
  typeof WaitlistBlocksSchema
> = {
  WaitlistModern: {
    ...WaitlistEditorsDefinition.WaitlistModern,
    icon: <CalendarClock className="text-primary" />,
    Editor: ModernWaitlistEditor,
    Configuration: ModernWaitlistConfiguration,
    Toolbar: ModernWaitlistToolbar,
  },
  BookingModern: {
    ...WaitlistEditorsDefinition.BookingModern,
    icon: <CalendarFold className="text-primary" />,
    Editor: ModernBookingWithWaitlistEditor,
    Configuration: ModernBookingWithWaitlistConfiguration,
    Toolbar: ModernBookingWithWaitlistToolbar,
  },
  WaitlistSimple: {
    ...WaitlistEditorsDefinition.WaitlistSimple,
    icon: <CalendarClock />,
    Editor: SimpleWaitlistEditor,
    Configuration: SimpleWaitlistConfiguration,
    Toolbar: SimpleWaitlistToolbar,
  },
  BookingSimple: {
    ...WaitlistEditorsDefinition.BookingSimple,
    icon: <CalendarFold />,
    Editor: SimpleBookingWithWaitlistEditor,
    Configuration: SimpleBookingWithWaitlistConfiguration,
    Toolbar: SimpleBookingWithWaitlistToolbar,
  },
};

export const WaitlistBlocks: Record<
  string,
  {
    schema: (typeof WaitlistBlocksSchema)[keyof typeof WaitlistBlocksSchema];
    editor: EditorDocumentBlocksDictionary<
      typeof WaitlistBlocksSchema
    >[keyof typeof WaitlistBlocksSchema];
    defaultMetadata: (
      appName: string,
      appId: string,
    ) => Record<string, unknown>;
    allowedInFooter: boolean;
  }
> = Object.fromEntries(
  Object.entries(WaitlistBlocksSchema).map(([key, schema]) => [
    key,
    {
      schema,
      editor: WaitlistEditors[key as keyof typeof WaitlistBlocksSchema],
      defaultMetadata: WaitlistBlocksDefaultMetadata,
      allowedInFooter:
        WaitlistBlocksAllowedInFooter[key as keyof typeof WaitlistBlocksSchema],
    },
  ]),
);
