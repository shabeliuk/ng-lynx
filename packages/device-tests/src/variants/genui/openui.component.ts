import { ChangeDetectionStrategy, Component, type OnDestroy, type OnInit, signal } from '@angular/core';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';
import { createOpenUiLibrary, OpenuiRenderer, type ActionEvent, type ParseResult } from 'ng-lynx/genui';

import { BADGE } from './badge.component.js';

const RESPONSE = [
  '$notes = ""',
  '$stops = ["Kinkaku-ji"]',
  '$size = "Medium"',
  'root = Stack([hero, plan, stopsCard, field, echo, radios, availability, custom, actions], "column", false, "l")',
  'hero = Text("Trip planner", "h2")',
  'plan = Card([CardHeader("Kyoto, two days", "walking friendly"), day, tags, Separator()], "card")',
  'day = TextContent("Fushimi Inari at sunrise, tea by the river in the evening")',
  'tags = Row([Tag("temples"), Tag("food")])',
  'stopsCard = Card([CardHeader("Must-see", "Stops: " + @Count($stops)), stopList, addStop], "card")',
  'stopList = Stack(@Each($stops, "stop", Text(stop)))',
  'addStop = Button("Add a stop", Action([@Set($stops, @Append($stops, "Nishiki Market"))]), "tertiary")',
  'field = TextField("Anything to add?", "", null, null, null, "$notes")',
  'echo = Text("Notes: " + $notes)',
  'radios = RadioGroup(["Small", "Medium", "Large"], "Medium")',
  'slotsQuery = Query("check_availability", { notes: $notes }, { slots: [] })',
  'availability = Text("Available slots: " + @Count(slotsQuery.slots))',
  'custom = Badge("from our own component", Text("inside the badge"))',
  'actions = Buttons([Button("Refresh", Action([@Run(slotsQuery)]), "secondary"), Button("Looks great", Action([@ToAssistant("plan approved")]), "primary")])',
].join('\n');

/** The backend of `slotsQuery`: an async call, so the real round trip through lang-core runs. */
const toolProvider = {
  async check_availability(args: { notes?: string }): Promise<{ slots: string[] }> {
    await new Promise((resolve) => setTimeout(resolve, 400));
    const base = ['9:00 AM', '2:00 PM', '4:30 PM'];
    return { slots: args.notes ? base.slice(0, 2) : base };
  },
};

const CHUNK = 20;

/** An OpenUI response replayed in chunks, then live: its state, a query, an action and a component of our own. */
@Component({
  selector: 'app-openui',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LYNX_ELEMENTS, OpenuiRenderer],
  template: `
    <text class="line" [flatten]="false">Stream: {{ streaming() ? 'streaming' : 'complete, after ' + partialTrees() + ' partial trees' }}</text>
    <view class="genui-surface" [flatten]="false">
      <openui-renderer
        [response]="response()"
        [library]="library"
        [streaming]="streaming()"
        [toolProvider]="toolProvider"
        (action)="onAction($event)"
        (parseResult)="onParse($event)"
      />
    </view>
    <text class="line" [flatten]="false">Agent: {{ lastAction() }}</text>
    <text class="line" [flatten]="false">Parse: {{ parse() }}</text>
  `,
})
export class OpenuiComponent implements OnInit, OnDestroy {
  protected readonly library = createOpenUiLibrary({ components: [BADGE] });
  protected readonly toolProvider = toolProvider;
  protected readonly response = signal('');
  protected readonly streaming = signal(true);
  protected readonly lastAction = signal('none');
  protected readonly parse = signal('waiting');
  /** Trees drawn before the response was whole, so a flow can read afterwards that it streamed. */
  protected readonly partialTrees = signal(0);
  private timer: ReturnType<typeof setInterval> | undefined;

  ngOnInit(): void {
    let offset = 0;
    this.timer = setInterval(() => {
      offset += CHUNK;
      this.response.set(RESPONSE.slice(0, offset));
      if (offset >= RESPONSE.length) {
        clearInterval(this.timer);
        this.timer = undefined;
        this.streaming.set(false);
      }
    }, 150);
  }

  ngOnDestroy(): void {
    if (this.timer !== undefined) clearInterval(this.timer);
  }

  protected onAction(event: ActionEvent): void {
    this.lastAction.set(`${event.type} "${event.humanFriendlyMessage}"`);
  }

  protected onParse(result: ParseResult): void {
    if (this.streaming() && result.meta.statementCount > 0) this.partialTrees.update((count) => count + 1);
    this.parse.set(`${result.meta.statementCount} statements, ${result.meta.errors.length} errors${result.meta.incomplete ? ', incomplete' : ''}`);
  }
}
