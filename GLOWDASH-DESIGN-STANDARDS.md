# GLOWDASH — GLOBAL DESIGN STANDARDS

Implement the following universal design standards throughout GlowDash. These are permanent application-wide rules that must also be followed during all future development.

This update is focused on shared visual styling, layout consistency and interface behavior. Do not redesign individual pages, modify financial calculations or change existing user data.

## 1. Global text styling and contrast

Correct the unwanted rectangular backgrounds currently appearing behind text throughout GlowDash.

- Remove unwanted black, white and other colored rectangular backgrounds behind ordinary text.
- Text backgrounds should be transparent by default.
- Correct this globally rather than applying individual page-specific patches.
- Ensure text automatically maintains appropriate contrast against its actual background.
- Prevent white text on white backgrounds and dark text on dark backgrounds.
- Apply these corrections to the sidebar, navbar, greeting, clock, date, containers, menus, tables, forms and popups.
- Preserve intentional selected-tab highlights, status indicators and button backgrounds.
- Verify that all text remains readable when switching themes.

## 2. Page titles and navigation

- Display the current page or subpage name exclusively in the existing navbar location directly above the synchronization status.
- Automatically replace the displayed page name when navigating.
- Remove duplicate page titles from the main content area.
- Remove unnecessary spacing previously occupied by duplicate titles.
- Preserve meaningful container headings, category names and information labels.
- Preserve the existing sidebar, greeting, synchronization indicator, clock and date functionality.

## 3. Universal spacing and padding

Text, icons, buttons and other content must never touch the edges of their containing elements.

Establish reusable spacing variables using the following default measurements:

- Page outer margins: 20–24px.
- Container internal padding: 16–20px.
- Gap between containers: 16px.
- Table cell padding: 10–12px.
- Button horizontal padding: 12–16px.
- Button vertical padding: 8–10px.
- Dropdown menu padding: 10–12px.
- Gap between buttons: 8px.
- Popup padding: 20–24px.
- Input field padding: 10–12px.

Allow appropriate compact variations for calendars, tables, mobile layouts and other space-sensitive interfaces.

Maintain comfortable spacing without making pages unnecessarily large or introducing excessive scrolling.

Remove unnecessary nested containers and excessive empty space.

## 4. Universal button styling

Create a consistent, reusable button design system throughout GlowDash.

Buttons should share consistent:

- Shapes and corner rounding.
- Height and proportions.
- Internal padding.
- Font size and weight.
- Icon size and alignment.
- Hover and pressed states.
- Keyboard focus indicators.
- Disabled states.
- Spacing between adjacent buttons.

Use consistent action styling for Add, Save, Edit, Delete, Cancel, Undo, Redo and three-dot menus.

Colors may coordinate with the page's approved signature design or selected theme.

Maintain recognizable destructive-action styling for Delete and similar actions.

Avoid oversized buttons, unwanted decorative borders and unnecessary dotted outlines. Preserve accessible keyboard focus indicators.

Do not introduce buttons without working functionality.

## 5. Universal typography

Use a consistent typography hierarchy:

- Navbar page title: 22–24px, bold.
- Section headings: 18–20px, semibold.
- Container headings: 15–16px, semibold.
- Regular content: 14–15px.
- Supporting information, dates and counts: 12–13px.

Use responsive adjustments where necessary.

Maintain readable line spacing, consistent font weights and appropriate text alignment.

Decorative fonts may remain where intentionally used for approved artwork or branding.

## 6. Input fields and forms

Standardize the appearance of:

- Text inputs.
- Search fields.
- Number inputs.
- Date selectors.
- Select menus.
- Text areas.
- Checkboxes.
- Radio buttons.

Maintain consistent internal padding, rounded corners, readable text, placeholder contrast and focus states.

Preserve all existing validation and form functionality.

## 7. Dropdowns and action menus

Only one independent dropdown, action menu or date picker may remain open at a time.

- Opening another closes the previously opened menu.
- Clicking outside closes the menu.
- Escape closes the menu.
- Selecting an action closes the menu when appropriate.
- Navigation closes any remaining open menus.
- Menus must remain within the visible viewport.
- Menus must not become hidden behind other interface elements.
- Preserve intentionally nested submenu functionality.

Use consistent menu styling, spacing, icons and text alignment.

Expandable content sections are separate from dropdown action menus and may remain independently expanded unless a specific page requires otherwise.

## 8. Popups and modal windows

Create consistent popup styling throughout GlowDash.

Every applicable popup should have:

- A clearly readable heading.
- A visible close button.
- Comfortable internal padding.
- Consistent rounded corners.
- Proper text contrast.
- Consistent form spacing.
- Clearly positioned Save and Cancel actions.
- Appropriate scrolling when content exceeds the available screen height.

Prevent invisible account names, labels or other information when changing themes.

Preserve all existing popup functionality and unsaved-change protections.

## 9. Universal page structure

Maintain a consistent application structure.

- Primary actions near the top of the content area.
- Secondary navigation and management tools near the bottom where appropriate.
- No duplicate navigation or controls that perform the same action.
- No unnecessary introductory text or redundant headings.
- No unnecessary nested containers.
- Efficient use of available screen space.
- Consistent empty-state presentation.

Preserve existing approved page layouts. Do not automatically remove intentional banners or artwork from pages where their removal has not been approved.

## 10. Theme customization and permanent designs

Separate global theme styling from permanent feature-specific designs.

Global themes should continue to control applicable:

- Sidebar.
- Navbar.
- Page backgrounds.
- General navigation.
- Theme artwork.
- Global decorative effects.

Designated signature containers must retain their approved appearance regardless of the selected global theme.

Preserve existing approved signature designs, including:

- Finance: Coastal Glass.
- Tasks: permanent botanical priority quadrants.
- Projects: permanent botanical category cards.
- Notes: permanent botanical writing area and section headers.

Preserve their approved gradients, icons, decorative leaves, highlights and colors.

Do not allow global theme rules to overwrite permanent signature designs.

Restrict individual container customization so it cannot override designated signature designs.

Remove the previously identified Page Image & Layout, Arrange Containers and Reset Layout buttons throughout GlowDash.

Preserve stored user preferences and assets. Do not delete customization data unnecessarily.

Do not assign new permanent designs to additional pages without approval.

## 11. Decorative effects

Preserve beautiful theme artwork, butterflies, sparkles and other approved decorations.

However:

- Global decorative effects must appear behind functional content rather than floating over text, numbers, buttons or writing fields.
- Decorative elements must never intercept clicks.
- Decorations must not reduce readability.
- Permanent botanical leaves and icons must remain visible within their designated feature cards.
- Preserve existing decorative-effect settings.
- Respect reduced-motion accessibility preferences.

Remove unwanted yellow or gold interface borders while preserving intentional gold decorative artwork and approved yellow feature-card designs.

## 12. Consistent functionality

Preserve and standardize existing applicable behaviors for:

- Adding.
- Editing.
- Deleting.
- Saving.
- Searching.
- Filtering.
- Undoing and redoing.
- Opening and closing menus.

Destructive actions must retain appropriate confirmation or reliable Undo protection.

Do not remove working features, add unrelated functionality or change business logic.

## 13. Shared stylesheet and architecture

Inspect the existing styling architecture before implementing these changes.

Create or consolidate reusable shared design variables and components for typography, spacing, colors, buttons, inputs, containers, menus and popups.

Maintain clear separation between:

- Shared interface styles.
- Global theme styles.
- Permanent signature designs.
- Necessary page-specific styles.

Avoid unnecessary duplicated CSS, excessive specificity and blanket overrides that could damage existing approved layouts.

Use the existing application architecture wherever practical. Do not perform an unnecessary full stylesheet rewrite.

## 14. Permanent design guide

Create a file named GLOWDASH-DESIGN-STANDARDS.md in the repository root containing these approved design standards.

Ensure the repository's applicable Codex instructions, such as AGENTS.md, reference this document and require future updates to follow it.

Preserve any existing repository instructions.

Future page redesigns must follow these standards unless the user explicitly approves an exception.

## 15. Critical protections

- Do not modify Finance calculation formulas.
- Do not modify recurring financial schedule behavior as part of this update.
- Do not modify financial balances, transactions, accounts or forecasts.
- Do not change authentication, synchronization or database architecture.
- Do not delete or reset user data.
- Do not overwrite previously approved Planner designs.
- Do not introduce unrelated page redesigns.
- Do not introduce unnecessary dependencies.

Finance may receive the approved global visual corrections, but its existing functional logic and permanent Coastal Glass design must remain protected.

## 16. Testing and completion

Test the shared interface across all existing application pages and available themes.

Verify:

- Readable text without unwanted rectangular backgrounds.
- Correct navbar page names.
- No duplicate page titles.
- Comfortable padding and spacing.
- Consistent buttons, inputs, dropdowns and popups.
- Only one independent dropdown open at a time.
- No invisible popup content.
- Correct decorative-effect layering.
- Preservation of permanent signature designs.
- Desktop and mobile responsiveness.
- Existing application functionality.
- No Finance calculation regressions.
- No data loss or synchronization regressions.

Use isolated test data.

Complete the changes in the current cpriss1979/GlowDash.io repository.

Commit and push the completed work to a separate review branch.

Provide the exact branch link, commit hash, test results and a concise summary of changes.

Identify any standards that could not be implemented without risking existing functionality.

Do not automatically merge into main or deploy to the live website before user review.