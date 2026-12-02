import { PageFrame, PageFrameProps } from "./types"
import HeaderConstructor from "../Header"
import { componentRegistry } from "../registry"
import CardGridConstructor from "../CardGrid"
import SocialLinksConstructor from "../SocialLinks"
import ContentMetaConstructor from "../ContentMeta"
import VisitHistoryConstructor from "../VisitHistory"
import SearchLangFilterConstructor from "../SearchLangFilter"
import TocToggleConstructor from "../TocToggle"
import LanguageSwitcherConstructor from "../LanguageSwitcher"
import FooterConstructor from "../Footer"

const Header = HeaderConstructor()
const CardGrid = CardGridConstructor()
const SocialLinks = SocialLinksConstructor()
const ContentMeta = ContentMetaConstructor()
const VisitHistory = VisitHistoryConstructor()
const SearchLangFilter = SearchLangFilterConstructor()
const TocToggle = TocToggleConstructor()
const LanguageSwitcher = LanguageSwitcherConstructor()
const Footer = FooterConstructor()
componentRegistry.register("CardGrid", CardGridConstructor, "core")
componentRegistry.register("SocialLinks", SocialLinksConstructor, "core")
componentRegistry.register("ContentMeta", ContentMetaConstructor, "core")
componentRegistry.register("VisitHistory", VisitHistoryConstructor, "core")
componentRegistry.register("SearchLangFilter", SearchLangFilterConstructor, "core")
componentRegistry.register("TocToggle", TocToggleConstructor, "core")
componentRegistry.register("LanguageSwitcher", LanguageSwitcherConstructor, "core")
componentRegistry.register("Footer", FooterConstructor, "core")

/**
 * The default page frame — three-column layout with left sidebar, center
 * content (header + body + afterBody), and right sidebar, followed by a footer.
 *
 * This is the original Quartz layout, extracted from renderPage.tsx.
 */
export const DefaultFrame: PageFrame = {
  name: "default",
  render({
    componentData,
    header,
    beforeBody,
    pageBody: Content,
    afterBody,
    left,
    right,
  }: PageFrameProps) {
    return (
      <>
        <div class="left sidebar">
          {left.map((BodyComponent) => (
            <BodyComponent {...componentData} />
          ))}
          <TocToggle {...componentData} />
        </div>
        <div class="center">
          <div class="page-header">
            <Header {...componentData}>
              {header.map((HeaderComponent) => (
                <HeaderComponent {...componentData} />
              ))}
            </Header>
            <div class="popover-hint">
              <VisitHistory {...componentData} />
              <SearchLangFilter {...componentData} />
              {beforeBody.map((BodyComponent) => (
                <BodyComponent {...componentData} />
              ))}
              <ContentMeta {...componentData} />
            </div>
          </div>
          <Content {...componentData} />
          <hr />
          <div class="page-footer">
            {afterBody.map((BodyComponent) => (
              <BodyComponent {...componentData} />
            ))}
          </div>
          <CardGrid {...componentData} />
        </div>
        <div class="right sidebar">
          {right.map((BodyComponent) => (
            <BodyComponent {...componentData} />
          ))}
        </div>
        <Footer {...componentData} />
        <SocialLinks {...componentData} />
        <LanguageSwitcher {...componentData} />
      </>
    )
  },
}
