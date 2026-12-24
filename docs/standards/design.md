# Screen and form standard (core)

Each rule is a test that a reviewer answers with yes or no, on a mockup, a screenshot or the running page. Focus, keyboard, `aria` attributes and the server's refusal need the running page or a test. A "no" is a finding.

The standard says how a screen behaves. Colours, fonts, sizes and brand stand in the [project sheet](project.md). A rule that blocks a good screen is changed here, with the reason. A rule that fits no screen yet stays.

Basis: Dieter Rams' ten principles, Nielsen's ten usability heuristics, the Gestalt laws of proximity, similarity and alignment, and WCAG 2.2 level AA. Sections 7 and 8 also use control-room practice: ISO 9241-110, ISO 9241-112, ISO 11064-5 and ISA-101. The ISO and ISA texts are sold; the rules use their published principles, not quoted clauses.

## 1. Content and structure

| # | Rule | Test on a screen |
| --- | --- | --- |
| STD-S1 | One screen serves one main decision | Name the decision. A screen with two is split |
| STD-S2 | Every element is needed | Remove each element in turn. If nothing is lost, it goes |
| STD-S3 | The usual task comes first, the rest is one step away | The usual task shows at most seven controls. An advanced control says what it holds. A required field is never hidden |
| STD-S4 | One place for each kind of thing | Title, tabs, main action, status and errors sit in the same place on every screen |
| STD-S5 | Space groups before lines do | The gap inside a group is smaller than the gap between groups. No box inside a box, no line inside a line |
| STD-S6 | Type makes the hierarchy | Page title, section title, body text. At most two font families. A fourth level needs a reason |
| STD-S7 | One scale for space, type and size | Every value comes from the project sheet. None is picked by eye |
| STD-S8 | Things of one kind line up | Labels, values and buttons form columns. Three or more items of one kind are a list or a table. Stacked fields share one width |
| STD-S9 | The screen stays still | Nothing moves on load or save. Focus, selection and scroll stay where the person was |
| STD-S10 | One action has one path | No action appears twice. Its keyboard path, and dragging in a list with an order, do not count |

## 2. Colour, signs and icons

| # | Rule | Test on a screen |
| --- | --- | --- |
| STD-S11 | Colour has a role | A neutral base and at most two accents, for actions. Status colours mark state only |
| STD-S12 | Colour is never the only sign | Remove the colour. Every state still reads in words |
| STD-S13 | An icon marks only a small helper action | These are the only ones: help, move, More, open and close, search. No icon in a message, an error, a heading or a button that has a word |
| STD-S14 | What can be pressed looks so, and nothing else does | Buttons look alike on every screen. Links are underlined. Plain text is not blue, underlined or boxed |

## 3. Words

| # | Rule | Test on a screen |
| --- | --- | --- |
| STD-S15 | One word for one thing | Each term stands in the project's glossary. No synonym on another screen |
| STD-S16 | The reader's words | No database word, code, key or status number. A customer page says question and answer, not field and input |
| STD-S17 | A button names its effect | It is a verb phrase, such as "Save change" |
| STD-S18 | A choice with consequences states its effect | One plain sentence names who or what changes |
| STD-S19 | Numbers show unit and basis | "30.00 EUR per month", not "30" |
| STD-S20 | A date cannot be misread | A date to type or to compare in a table has one numeric form. A date in a sentence has the full month. The year is never dropped. The time zone is named once per page |
| STD-S21 | A label is stored with the data, not in the screen | A field without a label shows its key, so that the gap is seen. A check fails a field in use without a label |
| STD-S22 | A label stays on one line | At each width of the project, no step, tab or button label wraps |
| STD-S23 | Text is short and true | At most 25 words in a sentence. Each fact stands once on a screen |

## 4. Six kinds of control

The kind follows from what the control does, not from where it sits. So a person reads the effect before pressing.

| Kind | Use it when the control | Never |
| --- | --- | --- |
| Primary button | does the one thing the screen is for | twice on one screen; for navigation |
| Secondary button | does a second change beside the primary | more than two beside a primary |
| Destructive button | deletes, cancels or refuses something that is hard to take back | filled in red outside its own confirm dialog |
| Text button | does a small, repeated change, such as Add, Clear or Undo | the main action; navigation |
| Link | opens a page, tab or section, and changes no data | a box around it; a change of data |
| Icon button | moves one object of a list, or opens its options | in place of a word that fits |

- **STD-S24.** **The test of a link:** a control that opens a page, tab or section, or moves to a place on the page, and changes no data is a link. Every other control of this table is a button.
- **STD-S25.** **Order in a form:** primary, secondary, then "Cancel" as a text button. In a list row, the object's name is the link.
- **STD-S26.** **An action that the state forbids** is not drawn as a disabled button. One sentence says why, and when it can be done.
- **STD-S27.** **An action that the person may never take** is absent.
- **STD-S28.** **A removal that Undo reverses** needs no dialog. One that cannot be undone opens a dialog that names what goes.

## 5. Fields

| # | Field | Rule |
| --- | --- | --- |
| STD-S29 | Several choices from a long list | More than five items: one field that opens a list with a search box. No long row of checkboxes |
| STD-S30 | A yes or no question | A switch, only where "off" is a safe answer. Otherwise two radio buttons, with neither chosen. The state stands beside it in words. Where "no" and "not answered" differ, the stored answer keeps them apart |
| STD-S31 | A consent or confirmation | A checkbox, never ticked in advance |
| STD-S32 | A value that must exist elsewhere | A picker fed from the data, never free text. A stored value that is gone stays visible and says so |
| STD-S33 | A number | A text field with a number keyboard and no arrows. The limits are said in words, and the server checks them again |
| STD-S34 | A date | One field, never three boxes. It takes dots, slashes, spaces and a pasted date. A day that does not exist is refused in words |
| STD-S35 | A term that needs explaining | A "?" button beside it, reached by keyboard, closed by Escape. It never holds the only copy of a rule |
| STD-S36 | An order to change | Buttons and keys move an item. Dragging is an extra, never the only way |

## 6. Forms and errors

- **STD-S37.** **A required choice starts empty.** The page presets a value only where the specification names it.
- **STD-S38.** **The send button stays active.** Missing input never turns it off.
- **STD-S39.** **A press checks every field first.** If one is wrong, nothing is sent.
- **STD-S40.** **A wrong field gets four signs:** a border in the error colour, a sentence under the field, `aria-invalid`, and `aria-describedby` that names the sentence.
- **STD-S41.** **The sentence says what to do:** "Choose a reason." It never says only "Invalid" or "Error".
- **STD-S42.** **Focus moves to the first wrong field.** A form of more than one screen, or more than six fields, also gets a summary at the top. Focus then goes to the summary. Each line links to its field.
- **STD-S43.** **No error before the first press.** A corrected field loses its signs.
- **STD-S44.** **An optional field says "(optional)".** A required one carries `aria-required`.
- **STD-S45.** **The server decides.** It refuses the same input, and the page marks the field it names.
- **STD-S46.** **A busy button** shows progress and ignores a second press.
- **STD-S47.** **One form at a time.** An open form replaces the buttons that opened it. "Cancel" sends nothing and returns focus to the button that opened the form.

Why the button stays active: a disabled button does not say which field is missing. It also takes no keyboard focus, so a person with a screen reader may never find it.

**Test of each form.** A press with an empty field sends no request. The control has both `aria` attributes, and the named sentence is visible. Focus is on the control, or on the summary. After a valid answer the signs are gone, and the press writes.

## 7. States and results

| # | State | Rule |
| --- | --- | --- |
| STD-S48 | Empty | One sentence says what is missing, then the one action that fills it |
| STD-S49 | Loading | One line of plain text where the content will appear |
| STD-S50 | Load failure | Plain words, whose fault it is, and "Try again". Never a code |
| STD-S51 | Refusal of an action | A message beside the button that was pressed. It says what happened and what to do, and stays until the person acts |
| STD-S52 | Finished action | The new state shows where the person looks, within one second. No silent success |
| STD-S53 | Late failure | An action that fails after the person moved on shows a message that does not close by itself |
| STD-S54 | Notification | Announced to screen readers without moving focus. One with an action, such as Undo, has no timer |
| STD-S55 | Not built yet | The place says what it will do and what to use now. No project words such as slice or ticket |

Empty, loading, error and refused states are drawn in the mockup before they are built.

## 8. Screens that people use all day

This section holds for staff screens: offices, administration, consoles.

| # | Rule | Test on a screen |
| --- | --- | --- |
| STD-S56 | The normal state shows no status colour | With nothing to do, no green, amber or red shows |
| STD-S57 | What needs action is seen first | The waiting item is first in its list and carries the only status colour |
| STD-S58 | Every warning says what to do now | A notice without an action is removed |
| STD-S59 | Nobody copies a value from one page to another | Every value that a decision needs is on its screen |
| STD-S60 | Who and where is always visible | The person, the role, and live or test show on every page |
| STD-S61 | A list is an overview | Details, keys and logs are one step further |
| STD-S62 | A state is words, without a box | No filled or bordered box holds a state, a count or a chosen value |
| STD-S63 | A table behaves like a spreadsheet | Numbers align right with equal decimals. Lists of over ten rows sort and filter |
| STD-S64 | A waiting item shows its age | Each waiting row says since when. Data that can be old says when it was read |

## 9. Pages that sell something

This section holds only for a project with an offer or a checkout.

- **STD-S65.** No paid option is selected in advance.
- **STD-S66.** A price is the total to pay, with its currency.
- **STD-S67.** A badge states a fact that can be checked, and its basis: "Most sold, last 30 days".
- **STD-S68.** A countdown or urgent text states a real deadline.
- **STD-S69.** A change of an option shows the new total and everything else that changes.
- **STD-S70.** A limit stands beside the feature it limits.
- **STD-S71.** On a phone, the choice and the total stay visible until payment.
- **STD-S72.** A closed document returns the person to the same place, with the choice kept.

These are design rules, not legal advice. The project's [norms file](../requirements/norms.md) names the law that applies.

## 10. Accessibility

- **STD-S73.** Text has a contrast of at least 4.5 to 1. Field borders and marks have 3 to 1.
- **STD-S74.** A target is at least 24 by 24 px.
- **STD-S75.** Everything the mouse does, the keyboard does too. Focus is visible, and its order is the reading order.
- **STD-S76.** Each field has a real label. A placeholder is not a label.
- **STD-S77.** Movement stops when the person asked the system for less motion. No information depends on movement.
- **STD-S78.** An automated scan runs at each width of the project. It does not replace a test with a screen reader.

## 11. How a screen is checked

1. {{OWNER}} approves a clickable mockup before the screen is built. Without one, the screenshots go to {{OWNER}} before the merge (rules s. 8). Invented data is marked as invented.
2. The pull request shows each changed state at each width of the project.
3. A Design thread that did not build the screen reads it against this standard and the approved mockup.
4. A clean code review is not a screen check.
