# Mobile workspace navigation

At 700px and below the shared React shell uses its full width. Desktop keeps the
existing sidebar preference, Chrome-style tabs and utility-bar placement. Mobile
presentation does not overwrite those preferences.

- The utility bar is a 52px primary row, excluding safe areas, at the top. It holds
  Menu, the existing company selector and More actions. Secondary controls and
  weather remain available in the expanded area; their permissions and callbacks
  are unchanged. Popovers measure the actual bar and visible viewport.
- Menu opens `MobileNavigationDrawer`, a native modal dialog containing the same
  recursive NavigationTree. Native modality traps focus and makes the background
  inert. Close control, outside backdrop and Escape dismiss it; selecting a leaf
  dismisses it, expanding a branch does not. Drawer state is independent of the
  persisted desktop compact setting. The tree retains its scoped expansion state.
- A 44px workspace row shows the active title and open-workspaces control. The
  existing workspace history menu supplies switching, guarded closing and reopening,
  current-page identity and draft indicators. Desktop tabs remain unchanged. No
  separate mobile destination or document store is introduced.
- `ResponsiveStepper` retains the owning workflow's actual step controls inside
  `AnimatedCollapse`. Mobile presents the current name/count and segmented progress;
  desktop uses the original navigation. The shared financial editor (invoices,
  receipts, structured quotations), expenses and recurrence editor use it. All
  validation, disabled steps, confirmations and writes remain in the feature.
  Proposals use independent editor tabs, not a sequential wizard; preserve those.
- The mobile financial editor uses flex space supplied by the shell: its fields
  scroll above a natural-height action footer. Expanded steps have bounded scrolling.
  No guessed header offsets or fixed field sizes. Inputs retain 16px text, 44px
  touch controls, safe areas and the user's zoom. Manual/AI/JSON controls remain
  available even with the stepper collapsed; AI-only guidance is conditional.
- Reuse theme and global motion tokens. Do not fork mobile navigation definitions,
  duplicate business selectors, remount editors for animation, or force new saved
  preferences just to change responsive presentation.

## Verification

`mobile-shell.spec.ts` covers 320, 360, 375, 390, 414 and 430px, drawer disclosure and
Escape, full workspace width, compact header, switching, closing/reopening and
three themes. `document-review.spec.ts` adds mobile invoice/receipt/quotation
switching, retained invoice edits and footer access after viewport-height reduction.
The registry-driven `mobile-sections.spec.ts` audits empty/error layout states;
these are distinct from populated workflow tests. Reduced browser viewport height
is a keyboard-layout simulation, not physical iOS/Android keyboard verification.
Live device, authenticated production and deployment checks remain pending.
