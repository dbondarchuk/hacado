import { ReaderDocumentBlocksDictionary } from "@hacado/builder/reader";
import { BlogReaders } from "../apps/blog/blocks/readers";
import { BLOG_APP_NAME } from "../apps/blog/const";
import { FormsReaders } from "../apps/forms/blocks/readers";
import { FORMS_APP_NAME } from "../apps/forms/const";
import { GiftCardStudioReaders } from "../apps/gift-card-studio/blocks/readers";
import { GIFT_CARD_STUDIO_APP_NAME } from "../apps/gift-card-studio/const";
import { GoogleBusinessProfileReaders } from "../apps/google-business-profile/blocks/readers";
import { GOOGLE_BUSINESS_PROFILE_APP_NAME } from "../apps/google-business-profile/const";
import { InstagramReaders } from "../apps/instagram/blocks/readers";
import { INSTAGRAM_APP_NAME } from "../apps/instagram/const";
import { MyCabinetReaders } from "../apps/my-cabinet/blocks/readers";
import { MY_CABINET_APP_NAME } from "../apps/my-cabinet/const";
import { WaitlistReaders } from "../apps/waitlist/blocks/readers";
import { WAITLIST_APP_NAME } from "../apps/waitlist/const";

export const AppsBlocksReaders: Record<
  string,
  ReaderDocumentBlocksDictionary<any>
> = {
  [BLOG_APP_NAME]: BlogReaders,
  [FORMS_APP_NAME]: FormsReaders,
  [GIFT_CARD_STUDIO_APP_NAME]: GiftCardStudioReaders,
  [INSTAGRAM_APP_NAME]: InstagramReaders,
  [GOOGLE_BUSINESS_PROFILE_APP_NAME]: GoogleBusinessProfileReaders,
  [WAITLIST_APP_NAME]: WaitlistReaders,
  [MY_CABINET_APP_NAME]: MyCabinetReaders,
};
