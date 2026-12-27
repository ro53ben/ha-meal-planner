import { LitElement, html, nothing } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { panelStyles } from "./styles";
import {
  DRINK_OPTIONS,
  DayRule,
  Dish,
  HomeAssistant,
  PROTEIN_OPTIONS,
  PlanEntry,
  PlannerSnapshot,
  STARCH_OPTIONS,
  SwapSuggestion,
  WEEKDAY_NAMES,
  WEEKDAY_SHORT,
  WeeklyTargets,
  formatAllowedDays,
} from "./types";

type ActiveTab = "plan" | "dishes" | "history" | "settings";
type DishFilter = "all" | "active" | "resting" | "takeaway";

@customElement("meal-planner-panel")
export class MealPlannerPanel extends LitElement {
  static styles = panelStyles;

  @property({ attribute: false }) public hass!: HomeAssistant;
  @property({ type: Boolean }) public narrow = false;

  @state() private _snapshot: PlannerSnapshot | null = null;
  @state() private _tab: ActiveTab = "plan";
  @state() private _loading = true;
  @state() private _busy = false;
  @state() private _toast: string | null = null;

  // Dish tab state
  @state() private _dishSearch = "";
  @state() private _dishFilter: DishFilter = "all";
  @state() private _editingDish: Dish | null = null;
  @state() private _isNewDish = false;

  // Day modal state
  @state() private _selectedDate: string | null = null;
  @state() private _suggestions: SwapSuggestion[] = [];
  @state() private _includeOtherSlots = false;
  @state() private _swapTargetDate = "";
  @state() private _manualPickDishId = "";
  @state() private _customMealText = "";
  @state() private _actualCustomText = "";
  @state() private _bumpToTomorrow = true;
  @state() private _takeawayAsUnplanned = false;

  // Rules & Import state
  @state() private _draftRules: DayRule[] = [];
  @state() private _draftTargets: WeeklyTargets = {
    min_fish_per_week: 1,
    max_wildcards_per_week: 1,
    min_repeat_gap_days: 14,
    protein_repeat_gaps: { sausages: 7 },
  };
  @state() private _importCalendarEntity = "";
  @state() private _importDays = 35;
  @state() private _importSchedule = false;

  private _unsub: (() => Promise<void>) | null = null;
  private _toastTimer: number | null = null;

  public connectedCallback(): void {
    super.connectedCallback();
    void this._subscribe();
  }

  public disconnectedCallback(): void {
    super.disconnectedCallback();
    if (this._unsub) {
      void this._unsub();
      this._unsub = null;
    }
    if (this._toastTimer) {
      window.clearTimeout(this._toastTimer);
    }
  }

  protected updated(changed: Map<string, unknown>): void {
    if (changed.has("hass") && this.hass && !this._unsub && !this._snapshot) {
      void this._subscribe();
    }
  }

  private async _subscribe(): Promise<void> {
    if (!this.hass?.connection || this._unsub) return;
    this._loading = true;
    try {
      const initial = await this.hass.callWS<PlannerSnapshot>({
        type: "meal_planner/get_state",
      });
      this._applySnapshot(initial);
      this._unsub = await this.hass.connection.subscribeMessage<PlannerSnapshot>(
        (snap) => this._applySnapshot(snap),
        { type: "meal_planner/subscribe" }
      );
    } catch (err) {
      console.error("Failed to connect to meal_planner WebSocket:", err);
      this._showToast("Failed to load Meal Planner");
    } finally {
      this._loading = false;
    }
  }

  private _applySnapshot(snap: PlannerSnapshot): void {
    this._snapshot = snap;
    this._draftRules = snap.day_rules.map((r) => ({ ...r }));
    this._draftTargets = {
      ...snap.weekly_targets,
      protein_repeat_gaps: {
        sausages: 7,
        ...(snap.weekly_targets.protein_repeat_gaps ?? {}),
      },
    };
    if (!this._importCalendarEntity) {
      const cals = this._availableCalendars();
      const legacy = cals.find((c) => c.includes("menu") && c !== snap.settings.calendar_entity);
      this._importCalendarEntity = legacy || cals[0] || "";
    }
  }

  private _showToast(msg: string): void {
    this._toast = msg;
    if (this._toastTimer) window.clearTimeout(this._toastTimer);
    this._toastTimer = window.setTimeout(() => {
      this._toast = null;
    }, 3000);
  }

  private _availableCalendars(): string[] {
    if (!this.hass?.states) return [];
    return Object.keys(this.hass.states)
      .filter((id) => id.startsWith("calendar."))
      .sort();
  }

  private _dishMap(): Map<string, Dish> {
    const map = new Map<string, Dish>();
    for (const d of this._snapshot?.dishes ?? []) {
      map.set(d.id, d);
    }
    return map;
  }

  private _addDays(iso: string, offset: number): string {
    const [y, m, d] = iso.split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d + offset));
    return dt.toISOString().slice(0, 10);
  }

  private _formatDateHeading(iso: string): { weekday: string; shortDate: string } {
    const [y, m, d] = iso.split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    const weekday = dt.toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" });
    const shortDate = dt.toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    });
    return { weekday, shortDate };
  }

  private _entryDisplayTitle(entry: PlanEntry | undefined, dishes: Map<string, Dish>): string | null {
    if (!entry) return null;
    if (entry.status === "skipped") return entry.actual_custom_text || null;
    if (entry.actual_custom_text) return entry.actual_custom_text;
    if (entry.actual_dish_id) return dishes.get(entry.actual_dish_id)?.name ?? null;
    if (entry.planned_custom_text) return entry.planned_custom_text;
    if (entry.planned_dish_id) return dishes.get(entry.planned_dish_id)?.name ?? null;
    return null;
  }

  private _entryDish(entry: PlanEntry | undefined, dishes: Map<string, Dish>): Dish | null {
    if (!entry || entry.status === "skipped") return null;
    const id = entry.actual_dish_id || (!entry.actual_custom_text ? entry.planned_dish_id : null);
    return id ? dishes.get(id) ?? null : null;
  }

  // --- Actions ---

  private async _generatePlan(overwriteUnlocked: boolean): Promise<void> {
    if (!this._snapshot || this._busy) return;
    this._busy = true;
    try {
      const res = await this.hass.callWS<{ modified_dates: string[] }>({
        type: "meal_planner/generate_plan",
        start_date: this._snapshot.today,
        days: this._snapshot.horizon_days,
        overwrite_unlocked: overwriteUnlocked,
      });
      this._showToast(
        res.modified_dates.length
          ? `Planned ${res.modified_dates.length} day(s)`
          : "All days already planned or locked"
      );
    } finally {
      this._busy = false;
    }
  }

  private async _syncCalendar(): Promise<void> {
    if (this._busy) return;
    this._busy = true;
    try {
      const res = await this.hass.callWS<Record<string, number>>({
        type: "meal_planner/sync_calendar",
      });
      this._showToast(
        `Synced: ${res.created} new, ${res.updated} updated, ${res.deleted} removed`
      );
    } finally {
      this._busy = false;
    }
  }

  private async _openDayModal(iso: string): Promise<void> {
    this._selectedDate = iso;
    this._includeOtherSlots = false;
    this._swapTargetDate = "";
    this._manualPickDishId = "";
    const entry = this._snapshot?.entries[iso];
    this._customMealText = entry?.planned_custom_text ?? "";
    this._actualCustomText = entry?.actual_custom_text ?? "";
    this._bumpToTomorrow = true;
    this._takeawayAsUnplanned = false;
    await this._loadSuggestions(iso, false);
  }

  private async _loadSuggestions(iso: string, includeOtherSlots: boolean): Promise<void> {
    const res = await this.hass.callWS<{ suggestions: SwapSuggestion[] }>({
      type: "meal_planner/suggest_swaps",
      date: iso,
      include_other_slots: includeOtherSlots,
    });
    this._suggestions = res.suggestions;
  }

  private async _pickDishForSelectedDay(dishId: string): Promise<void> {
    if (!this._selectedDate) return;
    await this.hass.callWS({
      type: "meal_planner/set_meal",
      date: this._selectedDate,
      dish_id: dishId,
      locked: true,
    });
    this._selectedDate = null;
    this._showToast("Meal updated");
  }

  private async _setCustomMeal(): Promise<void> {
    if (!this._selectedDate || !this._customMealText.trim()) return;
    await this.hass.callWS({
      type: "meal_planner/set_meal",
      date: this._selectedDate,
      custom_text: this._customMealText.trim(),
      locked: true,
    });
    this._selectedDate = null;
    this._showToast("Custom meal saved");
  }

  private async _toggleLock(iso: string, currentLocked: boolean): Promise<void> {
    await this.hass.callWS({
      type: "meal_planner/set_meal",
      date: iso,
      locked: !currentLocked,
    });
    this._showToast(currentLocked ? "Day unlocked" : "Day locked");
  }

  private async _clearSelectedDay(): Promise<void> {
    if (!this._selectedDate) return;
    await this.hass.callWS({
      type: "meal_planner/set_meal",
      date: this._selectedDate,
      clear: true,
    });
    this._selectedDate = null;
    this._showToast("Day cleared");
  }

  private async _swapSelectedWithOther(): Promise<void> {
    if (!this._selectedDate || !this._swapTargetDate) return;
    await this.hass.callWS({
      type: "meal_planner/swap_days",
      date_a: this._selectedDate,
      date_b: this._swapTargetDate,
    });
    this._selectedDate = null;
    this._showToast("Swapped days");
  }

  private async _markEaten(iso: string): Promise<void> {
    await this.hass.callWS({
      type: "meal_planner/log_actual",
      date: iso,
      status: "eaten",
    });
    this._showToast("Marked as eaten");
  }

  private async _undoEaten(iso: string): Promise<void> {
    await this.hass.callWS({
      type: "meal_planner/log_actual",
      date: iso,
      status: "planned",
      actual_dish_id: null,
      actual_custom_text: null,
    });
    this._showToast("Reset to planned");
  }

  private async _logDifferentMeal(): Promise<void> {
    if (!this._selectedDate || !this._actualCustomText.trim()) return;
    await this.hass.callWS({
      type: "meal_planner/log_actual",
      date: this._selectedDate,
      status: "swapped",
      actual_custom_text: this._actualCustomText.trim(),
      bump_planned_to_next_day: this._bumpToTomorrow,
    });
    this._selectedDate = null;
    this._showToast(
      this._bumpToTomorrow
        ? "Logged & bumped planned meal to next available day"
        : "Actual meal logged"
    );
  }

  // --- Dish CRUD ---

  private async _pickTakeawayForSelectedDay(dish: Dish): Promise<void> {
    if (!this._selectedDate) return;
    if (this._takeawayAsUnplanned) {
      await this.hass.callWS({
        type: "meal_planner/log_actual",
        date: this._selectedDate,
        status: "swapped",
        actual_dish_id: dish.id,
        bump_planned_to_next_day: this._bumpToTomorrow,
      });
      this._selectedDate = null;
      this._showToast(
        this._bumpToTomorrow
          ? `Logged ${dish.name} & bumped planned meal to next available day`
          : `Logged ${dish.name}`
      );
    } else {
      await this.hass.callWS({
        type: "meal_planner/set_meal",
        date: this._selectedDate,
        dish_id: dish.id,
        locked: true,
      });
      this._selectedDate = null;
      this._showToast(`Planned ${dish.name}`);
    }
  }

  private _openNewDishModal(): void {
    this._isNewDish = true;
    this._editingDish = {
      id: "",
      name: "",
      proteins: ["none"],
      starches: ["none"],
      drinks: [],
      category: this._dishFilter === "takeaway" ? "takeaway" : "home",
      allowed_days: [1, 2, 3, 4],
      allow_bank_holidays: true,
      is_wildcard: false,
      seasons: ["all"],
      active: true,
      notes: "",
    };
  }

  private _openEditDishModal(dish: Dish): void {
    this._isNewDish = false;
    this._editingDish = {
      ...dish,
      proteins: [...dish.proteins],
      starches: [...dish.starches],
      drinks: [...(dish.drinks ?? [])],
      category: dish.category === "takeaway" ? "takeaway" : "home",
      allowed_days: [...dish.allowed_days],
      allow_bank_holidays: dish.allow_bank_holidays ?? true,
      seasons: [...dish.seasons],
    };
  }

  private _toggleDrink(drinks: string[], value: string): string[] {
    return drinks.includes(value)
      ? drinks.filter((d) => d !== value)
      : [...drinks, value];
  }

  private _toggleAllowedDay(days: number[], weekday: number): number[] {
    const next = days.includes(weekday)
      ? days.filter((d) => d !== weekday)
      : [...days, weekday].sort((a, b) => a - b);
    return next.length ? next : [weekday];
  }

  private _toggleChip(list: string[], value: string, allowNone = true): string[] {
    if (allowNone && value === "none") {
      return ["none"];
    }
    const filtered = list.filter((x) => x !== "none");
    const next = filtered.includes(value)
      ? filtered.filter((x) => x !== value)
      : [...filtered, value];
    return next.length ? next : allowNone ? ["none"] : [value];
  }

  private async _saveEditingDish(): Promise<void> {
    if (!this._editingDish || !this._editingDish.name.trim()) return;
    await this.hass.callWS({
      type: "meal_planner/save_dish",
      dish_id: this._editingDish.id || null,
      name: this._editingDish.name.trim(),
      proteins: this._editingDish.proteins,
      starches: this._editingDish.starches,
      drinks: this._editingDish.drinks,
      category: this._editingDish.category,
      allowed_days: this._editingDish.allowed_days,
      allow_bank_holidays: this._editingDish.allow_bank_holidays,
      is_wildcard: this._editingDish.is_wildcard,
      seasons: this._editingDish.seasons,
      active: this._editingDish.active,
      notes: this._editingDish.notes,
    });
    this._editingDish = null;
    this._showToast("Dish saved");
  }

  private _cloneEditingDish(): void {
    if (!this._editingDish) return;
    this._isNewDish = true;
    this._editingDish = {
      ...this._editingDish,
      id: "",
      name: `${this._editingDish.name} (Copy)`,
      proteins: [...this._editingDish.proteins],
      starches: [...this._editingDish.starches],
      drinks: [...(this._editingDish.drinks ?? [])],
      allowed_days: [...this._editingDish.allowed_days],
      seasons: [...this._editingDish.seasons],
    };
    this._showToast("Cloned — rename and tap Save Dish");
  }

  private async _deleteEditingDish(): Promise<void> {
    if (!this._editingDish?.id) return;
    await this.hass.callWS({
      type: "meal_planner/delete_dish",
      dish_id: this._editingDish.id,
    });
    this._editingDish = null;
    this._showToast("Dish deleted");
  }

  private async _toggleDishActive(dish: Dish, active: boolean): Promise<void> {
    await this.hass.callWS({
      type: "meal_planner/toggle_dish",
      dish_id: dish.id,
      active,
    });
  }

  // --- Rules & Import ---

  private async _saveRules(): Promise<void> {
    await this.hass.callWS({
      type: "meal_planner/save_rules",
      day_rules: this._draftRules,
      weekly_targets: this._draftTargets,
    });
    this._showToast("Rules saved");
  }

  private async _importFromCalendar(): Promise<void> {
    if (!this._importCalendarEntity || this._busy) return;
    this._busy = true;
    try {
      const res = await this.hass.callWS<{
        dishes_added: number;
        dishes_existing: number;
        entries_imported: number;
      }>({
        type: "meal_planner/import_calendar",
        source_calendar_entity: this._importCalendarEntity,
        days: this._importDays,
        import_schedule: this._importSchedule,
      });
      this._showToast(
        `Imported ${res.dishes_added} new dish(es) (${res.dishes_existing} already existed)`
      );
      this._tab = "dishes";
    } finally {
      this._busy = false;
    }
  }

  // --- Rendering ---

  protected render() {
    return html`
      <div class="topbar">
        <div class="topbar-row">
          <ha-menu-button .hass=${this.hass} .narrow=${this.narrow}></ha-menu-button>
          <h1 class="topbar-title">Meal Planner</h1>
          <button
            class="icon-btn ${this._tab === "settings" ? "active" : ""}"
            title="Rules & Settings"
            aria-label="Rules & Settings"
            @click=${() => (this._tab = this._tab === "settings" ? "plan" : "settings")}
          >
            <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
              <path d="M12,15.5A3.5,3.5 0 0,1 8.5,12A3.5,3.5 0 0,1 12,8.5A3.5,3.5 0 0,1 15.5,12A3.5,3.5 0 0,1 12,15.5M19.43,12.97C19.47,12.65 19.5,12.33 19.5,12C19.5,11.67 19.47,11.34 19.43,11L21.54,9.37C21.73,9.22 21.78,8.95 21.66,8.73L19.66,5.27C19.54,5.05 19.27,4.96 19.05,5.05L16.56,6.05C16.04,5.66 15.5,5.32 14.87,5.07L14.5,2.42C14.46,2.18 14.25,2 14,2H10C9.75,2 9.54,2.18 9.5,2.42L9.13,5.07C8.5,5.32 7.96,5.66 7.44,6.05L4.95,5.05C4.73,4.96 4.46,5.05 4.34,5.27L2.34,8.73C2.21,8.95 2.27,9.22 2.46,9.37L4.57,11C4.53,11.34 4.5,11.67 4.5,12C4.5,12.33 4.53,12.65 4.57,12.97L2.46,14.63C2.27,14.78 2.21,15.05 2.34,15.27L4.34,18.73C4.46,18.95 4.73,19.03 4.95,18.95L7.44,17.94C7.96,18.34 8.5,18.68 9.13,18.93L9.5,21.58C9.54,21.82 9.75,22 10,22H14C14.25,22 14.46,21.82 14.5,21.58L14.87,18.93C15.5,18.67 16.04,18.34 16.56,17.94L19.05,18.95C19.27,19.03 19.54,18.95 19.66,18.73L21.66,15.27C21.78,15.05 21.73,14.78 21.54,14.63L19.43,12.97Z" />
            </svg>
          </button>
        </div>
        <div class="tabs">
          <button
            class="tab ${this._tab === "plan" ? "active" : ""}"
            @click=${() => (this._tab = "plan")}
          >
            Plan
          </button>
          <button
            class="tab ${this._tab === "dishes" ? "active" : ""}"
            @click=${() => (this._tab = "dishes")}
          >
            Dishes (${this._snapshot?.dishes.length ?? 0})
          </button>
          <button
            class="tab ${this._tab === "history" ? "active" : ""}"
            @click=${() => (this._tab = "history")}
          >
            History
          </button>
        </div>
      </div>

      <div class="container">
        ${this._loading || !this._snapshot
          ? html`<div class="empty">Loading Meal Planner...</div>`
          : this._tab === "plan"
            ? this._renderPlanTab()
            : this._tab === "dishes"
              ? this._renderDishesTab()
              : this._tab === "history"
                ? this._renderHistoryTab()
                : this._renderSettingsTab()}
      </div>

      ${this._selectedDate ? this._renderDayModal() : nothing}
      ${this._editingDish ? this._renderDishModal() : nothing}
      ${this._toast ? html`<div class="toast">${this._toast}</div>` : nothing}
    `;
  }

  private _renderPlanTab() {
    const snap = this._snapshot!;
    const dishes = this._dishMap();
    const dates: string[] = [];
    for (let i = 0; i < snap.horizon_days; i++) {
      dates.push(this._addDays(snap.today, i));
    }

    return html`
      <div class="action-bar">
        <button
          class="btn btn-primary"
          ?disabled=${this._busy || snap.dishes.length === 0}
          @click=${() => this._generatePlan(false)}
        >
          Fill Blank Days
        </button>
        <button
          class="btn"
          ?disabled=${this._busy || snap.dishes.length === 0}
          @click=${() => this._generatePlan(true)}
        >
          Re-roll Unlocked
        </button>
        ${snap.settings.calendar_entity
          ? html`
              <button
                class="btn"
                ?disabled=${this._busy}
                @click=${() => this._syncCalendar()}
              >
                Sync Calendar
              </button>
            `
          : nothing}
      </div>

      ${snap.dishes.length === 0
        ? html`
            <div class="card empty">
              <p>Your dish library is empty.</p>
              <button
                class="btn btn-primary"
                @click=${() => (this._tab = "settings")}
              >
                Import from Existing Calendar
              </button>
              <button
                class="btn"
                style="margin-left: 8px;"
                @click=${() => {
                  this._tab = "dishes";
                  this._openNewDishModal();
                }}
              >
                + Add Dish
              </button>
            </div>
          `
        : nothing}

      ${dates.map((iso, idx) => {
        const entry = snap.entries[iso];
        const title = this._entryDisplayTitle(entry, dishes);
        const dish = this._entryDish(entry, dishes);
        const warnings = snap.warnings[iso] ?? [];
        const { weekday, shortDate } = this._formatDateHeading(iso);
        const isToday = idx === 0;
        const holidayName = snap.holidays?.[iso] ?? null;
        const plannedDiff =
          entry &&
          entry.status === "swapped" &&
          entry.planned_dish_id &&
          entry.planned_dish_id !== entry.actual_dish_id
            ? dishes.get(entry.planned_dish_id)?.name
            : null;

        return html`
          <div
            class="card day-card ${isToday ? "today" : ""}"
            @click=${() => this._openDayModal(iso)}
          >
            <div class="day-header">
              <div class="day-label">
                <span>${weekday}, ${shortDate}</span>
                ${isToday ? html`<span class="chip chip-primary">Today</span>` : nothing}
                ${holidayName ? html`<span class="chip chip-ok">Bank Hol: ${holidayName}</span>` : nothing}
                ${entry?.locked ? html`<span class="chip chip-muted">Locked</span>` : nothing}
              </div>
              <div class="chips">
                ${entry?.status === "eaten"
                  ? html`<span class="chip chip-ok">Eaten</span>`
                  : entry?.status === "swapped"
                    ? html`<span class="chip chip-ok">Swapped</span>`
                    : entry?.status === "skipped"
                      ? html`<span class="chip chip-muted">Skipped</span>`
                      : nothing}
              </div>
            </div>

            <div class="meal-title ${title ? "" : "unplanned"}">
              ${title || "Tap to plan a meal"}
            </div>

            ${plannedDiff
              ? html`<div class="meal-sub">Originally planned: ${plannedDiff}</div>`
              : nothing}

            <div class="chips">
              ${dish
                ? [
                    ...(dish.category === "takeaway"
                      ? [html`<span class="chip chip-primary">Takeaway / Out</span>`]
                      : []),
                    ...dish.proteins
                      .filter((p) => p !== "none")
                      .map((p) => html`<span class="chip">${p}</span>`),
                    ...dish.starches
                      .filter((s) => s !== "none")
                      .map((s) => html`<span class="chip">${s}</span>`),
                    ...(dish.drinks ?? []).map(
                      (dr) => html`<span class="chip">${dr}</span>`
                    ),
                  ]
                : nothing}
              ${warnings.map((w) => html`<span class="chip chip-warn">⚠ ${w}</span>`)}
            </div>
          </div>
        `;
      })}
    `;
  }

  private _renderDishesTab() {
    const snap = this._snapshot!;
    const q = this._dishSearch.trim().toLowerCase();
    const filtered = snap.dishes.filter((d) => {
      if (this._dishFilter === "active" && (!d.active || d.category === "takeaway")) return false;
      if (this._dishFilter === "resting" && (d.active || d.category === "takeaway")) return false;
      if (this._dishFilter === "takeaway" && d.category !== "takeaway") return false;
      if (q) {
        const hay = `${d.name} ${d.category} ${d.proteins.join(" ")} ${d.starches.join(" ")} ${(d.drinks ?? []).join(" ")} ${formatAllowedDays(d.allowed_days)} ${d.is_wildcard ? "wildcard" : ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return html`
      <div class="search-row">
        <input
          class="input"
          style="flex: 1; min-width: 180px;"
          type="search"
          placeholder="Search dishes, meat, starch..."
          .value=${this._dishSearch}
          @input=${(e: Event) => (this._dishSearch = (e.target as HTMLInputElement).value)}
        />
        <button class="btn btn-primary" @click=${() => this._openNewDishModal()}>
          + Add Dish
        </button>
      </div>

      <div class="action-bar">
        ${(["all", "active", "resting", "takeaway"] as DishFilter[]).map(
          (f) => html`
            <button
              class="btn btn-sm ${this._dishFilter === f ? "btn-primary" : ""}"
              @click=${() => (this._dishFilter = f)}
            >
              ${f === "all"
                ? "All"
                : f === "active"
                  ? "Home Active"
                  : f === "resting"
                    ? "Non-rota"
                    : "Takeaway / Out"}
            </button>
          `
        )}
      </div>

      ${filtered.length === 0
        ? html`<div class="empty">No dishes match your filter.</div>`
        : filtered.map((dish) => {
            const daysSince = dish.stats?.days_since;
            const isTakeaway = dish.category === "takeaway";
            return html`
              <div class="card dish-row ${dish.active ? "" : "resting"}">
                <div class="dish-info" style="cursor: pointer;" @click=${() => this._openEditDishModal(dish)}>
                  <div class="meal-title" style="margin-bottom: 4px;">${dish.name}</div>
                  <div class="chips">
                    ${isTakeaway ? html`<span class="chip chip-primary">Takeaway / Out</span>` : nothing}
                    ${dish.proteins
                      .filter((p) => p !== "none")
                      .map((p) => html`<span class="chip">${p}</span>`)}
                    ${dish.starches
                      .filter((s) => s !== "none")
                      .map((s) => html`<span class="chip">${s}</span>`)}
                    ${(dish.drinks ?? []).map(
                      (dr) => html`<span class="chip">${dr}</span>`
                    )}
                    ${!isTakeaway
                      ? html`<span class="chip chip-muted">${formatAllowedDays(dish.allowed_days)}</span>`
                      : nothing}
                    ${!isTakeaway && dish.allow_bank_holidays
                      ? html`<span class="chip chip-muted">Bank Hol</span>`
                      : nothing}
                    ${dish.is_wildcard ? html`<span class="chip chip-muted">Wildcard</span>` : nothing}
                    ${daysSince !== null && daysSince !== undefined
                      ? html`<span class="chip chip-muted">${daysSince}d ago</span>`
                      : nothing}
                  </div>
                </div>
                <label
                  class="switch"
                  title=${dish.active ? "Active in rotation" : "Non-rota (paused)"}
                  @click=${(e: Event) => e.stopPropagation()}
                >
                  <input
                    type="checkbox"
                    .checked=${dish.active}
                    @change=${(e: Event) =>
                      this._toggleDishActive(dish, (e.target as HTMLInputElement).checked)}
                  />
                  <span class="slider"></span>
                </label>
              </div>
            `;
          })}
    `;
  }

  private _renderHistoryTab() {
    const snap = this._snapshot!;
    const dishes = this._dishMap();

    // Past 30 days history (strictly yesterday and older, plus today only if already eaten/swapped)
    const historyDates: string[] = [];
    for (let i = 0; i <= 30; i++) {
      const iso = this._addDays(snap.today, -i);
      const e = snap.entries[iso];
      if (!e) continue;
      if (i === 0 && e.status !== "eaten" && e.status !== "swapped") continue;
      historyDates.push(iso);
    }

    return html`
      <div class="section-title" style="margin-top: 2px;">Recent History (tap any day to edit or confirm)</div>
      ${historyDates.length === 0
        ? html`<div class="card empty">No past meals logged yet.</div>`
        : historyDates.map((iso) => {
            const entry = snap.entries[iso];
            const title = this._entryDisplayTitle(entry, dishes) || "Skipped";
            const { weekday, shortDate } = this._formatDateHeading(iso);
            const chipClass =
              entry.status === "eaten" || entry.status === "swapped"
                ? "chip-ok"
                : entry.status === "planned"
                  ? "chip-warn"
                  : "chip-muted";
            const statusLabel =
              entry.status === "planned"
                ? "unconfirmed"
                : entry.status === "swapped"
                  ? "swapped (eaten)"
                  : entry.status;
            return html`
              <div
                class="card day-card day-header"
                style="margin-bottom: 6px;"
                @click=${() => this._openDayModal(iso)}
              >
                <span><strong>${weekday}, ${shortDate}</strong> — ${title}</span>
                <span class="chip ${chipClass}">${statusLabel}</span>
              </div>
            `;
          })}
    `;
  }

  private _renderSettingsTab() {
    const snap = this._snapshot!;
    const calendars = this._availableCalendars();

    return html`
      <div class="section-title" style="margin-top: 2px;">Day-of-Week Pinned Meals</div>
      <div class="card">
        ${this._draftRules.map((rule, idx) => html`
          <div class="rule-row">
            <strong>${WEEKDAY_NAMES[rule.weekday]}</strong>
            <select
              class="select"
              .value=${rule.pinned_dish_id ?? ""}
              @change=${(e: Event) => {
                const val = (e.target as HTMLSelectElement).value || null;
                const next = [...this._draftRules];
                next[idx] = { ...rule, pinned_dish_id: val };
                this._draftRules = next;
              }}
            >
              <option value="">Rotate from allowed dishes</option>
              ${snap.dishes.map(
                (d) =>
                  html`<option value=${d.id} ?selected=${rule.pinned_dish_id === d.id}>
                    Pin: ${d.name}
                  </option>`
              )}
            </select>
          </div>
        `)}

        <div class="section-title" style="margin-top: 14px;">Weekly Balance Targets</div>
        <div class="rule-row">
          <span>Min Fish/wk</span>
          <input
            class="input"
            type="number"
            min="0"
            max="7"
            .value=${String(this._draftTargets.min_fish_per_week)}
            @input=${(e: Event) =>
              (this._draftTargets = {
                ...this._draftTargets,
                min_fish_per_week: Number((e.target as HTMLInputElement).value),
              })}
          />
        </div>
        <div class="rule-row">
          <span>Max Wildcards</span>
          <input
            class="input"
            type="number"
            min="0"
            max="7"
            .value=${String(this._draftTargets.max_wildcards_per_week)}
            @input=${(e: Event) =>
              (this._draftTargets = {
                ...this._draftTargets,
                max_wildcards_per_week: Number((e.target as HTMLInputElement).value),
              })}
          />
        </div>
        <div class="rule-row">
          <span>Repeat Gap (d)</span>
          <input
            class="input"
            type="number"
            min="1"
            max="60"
            .value=${String(this._draftTargets.min_repeat_gap_days)}
            @input=${(e: Event) =>
              (this._draftTargets = {
                ...this._draftTargets,
                min_repeat_gap_days: Number((e.target as HTMLInputElement).value),
              })}
          />
        </div>
        <div class="rule-row">
          <span>Sausages Gap (d)</span>
          <input
            class="input"
            type="number"
            min="0"
            max="60"
            .value=${String(this._draftTargets.protein_repeat_gaps?.sausages ?? 7)}
            @input=${(e: Event) =>
              (this._draftTargets = {
                ...this._draftTargets,
                protein_repeat_gaps: {
                  ...(this._draftTargets.protein_repeat_gaps ?? {}),
                  sausages: Number((e.target as HTMLInputElement).value),
                },
              })}
          />
        </div>

        <div style="margin-top: 12px;">
          <button class="btn btn-primary" @click=${() => this._saveRules()}>
            Save Rules
          </button>
        </div>
      </div>

      <div class="section-title">Calendar Sync</div>
      <div class="card">
        <div class="meal-sub">
          Target calendar:
          <strong>${snap.settings.calendar_entity || "Not configured (set in HA Integration Options)"}</strong>
        </div>
        <div class="meal-sub">
          Bank holidays calendar:
          <strong>${snap.settings.holiday_calendar_entity || "Not configured (set in HA Integration Options)"}</strong>
        </div>
        <div class="meal-sub">
          Event time: ${snap.settings.event_start_time} – ${snap.settings.event_end_time}
        </div>
        <div class="meal-sub">
          Last synced: ${snap.settings.last_calendar_sync ? new Date(snap.settings.last_calendar_sync).toLocaleString("en-GB") : "Never"}
        </div>
        ${snap.settings.calendar_entity
          ? html`
              <button class="btn" ?disabled=${this._busy} @click=${() => this._syncCalendar()}>
                Sync Now
              </button>
            `
          : nothing}
      </div>

      <details class="card" style="margin-top: 14px;">
        <summary style="cursor: pointer; font-weight: 500; color: var(--secondary-text-color, #aaa);">
          One-off Migration: Import Dishes from Calendar
        </summary>
        <div style="margin-top: 12px;">
          <div class="field">
            <label>Source Home Assistant Calendar</label>
            <select
              class="select"
              style="width: 100%;"
              .value=${this._importCalendarEntity}
              @change=${(e: Event) =>
                (this._importCalendarEntity = (e.target as HTMLSelectElement).value)}
            >
              ${calendars.map(
                (c) => html`<option value=${c} ?selected=${c === this._importCalendarEntity}>${c}</option>`
              )}
            </select>
          </div>
          <div class="action-bar" style="align-items: center; margin-bottom: 10px;">
            <label style="font-size: 0.85rem; display: flex; align-items: center; gap: 6px;">
              <input
                type="checkbox"
                .checked=${this._importSchedule}
                @change=${(e: Event) =>
                  (this._importSchedule = (e.target as HTMLInputElement).checked)}
              />
              Also import upcoming schedule dates
            </label>
          </div>
          <button
            class="btn btn-primary"
            ?disabled=${this._busy || !this._importCalendarEntity}
            @click=${() => this._importFromCalendar()}
          >
            Import Dishes (Next ${this._importDays} Days)
          </button>
        </div>
      </details>
    `;
  }

  private _renderDayModal() {
    const iso = this._selectedDate!;
    const snap = this._snapshot!;
    const entry = snap.entries[iso];
    const dishes = this._dishMap();
    const { weekday, shortDate } = this._formatDateHeading(iso);
    const currentTitle = this._entryDisplayTitle(entry, dishes) || "Unplanned";
    const isFuture = iso > snap.today;
    const isEaten = entry?.status === "eaten";
    const isSwapped = entry?.status === "swapped";

    const otherDates: string[] = [];
    for (let i = 0; i < snap.horizon_days; i++) {
      const d = this._addDays(snap.today, i);
      if (d !== iso) otherDates.push(d);
    }

    return html`
      <div class="backdrop" @click=${() => (this._selectedDate = null)}>
        <div class="modal" @click=${(e: Event) => e.stopPropagation()}>
          <div class="modal-header">
            <h2 class="modal-title">${weekday}, ${shortDate}</h2>
            <button class="btn btn-sm" @click=${() => (this._selectedDate = null)}>Close</button>
          </div>

          <div class="meal-sub">Current: <strong>${currentTitle}</strong></div>

          <div class="action-bar">
            ${isEaten || isSwapped
              ? html`
                  <button
                    class="btn btn-sm"
                    style="background: rgba(76, 175, 80, 0.22); border-color: var(--success-color, #66bb6a); color: var(--success-color, #66bb6a);"
                    @click=${() => this._undoEaten(iso)}
                  >
                    ${isSwapped ? "Swapped ✓ (Undo)" : "Eaten ✓ (Undo)"}
                  </button>
                `
              : !isFuture
                ? html`
                    <button class="btn btn-sm" @click=${() => this._markEaten(iso)}>
                      Mark as Eaten
                    </button>
                  `
                : nothing}
            <button
              class="btn btn-sm"
              @click=${() => this._toggleLock(iso, Boolean(entry?.locked))}
            >
              ${entry?.locked ? "Unlock" : "Lock"}
            </button>
            <button class="btn btn-sm btn-danger" @click=${() => this._clearSelectedDay()}>
              Skip / Clear
            </button>
          </div>

          <div class="section-title">Pick Any Dish</div>
          <div class="search-row" style="margin-bottom: 12px;">
            <select
              class="select"
              style="flex: 1;"
              .value=${this._manualPickDishId}
              @change=${(e: Event) =>
                (this._manualPickDishId = (e.target as HTMLSelectElement).value)}
            >
              <option value="">Choose any dish from your library...</option>
              ${snap.dishes.map(
                (d) =>
                  html`<option value=${d.id}>
                    ${d.name}${!d.active ? " (Non-rota)" : ""}${d.category === "takeaway" ? " [Takeaway]" : ""}
                  </option>`
              )}
            </select>
            <button
              class="btn btn-sm btn-primary"
              ?disabled=${!this._manualPickDishId}
              @click=${() => this._pickDishForSelectedDay(this._manualPickDishId)}
            >
              Set
            </button>
          </div>

          <div class="section-title">Smart Suggestions</div>
          <div class="action-bar" style="margin-bottom: 8px;">
            <label style="font-size: 0.82rem; display: flex; align-items: center; gap: 6px;">
              <input
                type="checkbox"
                .checked=${this._includeOtherSlots}
                @change=${(e: Event) => {
                  this._includeOtherSlots = (e.target as HTMLInputElement).checked;
                  void this._loadSuggestions(iso, this._includeOtherSlots);
                }}
              />
              Show dishes from all days
            </label>
          </div>

          <div style="max-height: 220px; overflow-y: auto; margin-bottom: 12px;">
            ${this._suggestions.length === 0
              ? html`<div class="meal-sub">No active suggestions available.</div>`
              : this._suggestions.map(
                  (s) => html`
                    <div
                      class="suggestion-row"
                      @click=${() => this._pickDishForSelectedDay(s.dish_id)}
                    >
                      <div>
                        <strong>${s.name}</strong>
                        <div class="chips" style="margin-top: 3px;">
                          ${s.warnings.length === 0
                            ? html`<span class="chip chip-ok">Fits rules</span>`
                            : s.warnings.map((w) => html`<span class="chip chip-warn">⚠ ${w}</span>`)}
                          ${s.days_since_last !== null
                            ? html`<span class="chip chip-muted">${s.days_since_last}d ago</span>`
                            : html`<span class="chip chip-muted">New</span>`}
                        </div>
                      </div>
                      <span class="btn btn-sm">Pick</span>
                    </div>
                  `
                )}
          </div>

          <div class="section-title">Takeaway / Eating Out</div>
          ${(() => {
            const takeaways = snap.dishes.filter(
              (d) => d.category === "takeaway" && d.active
            );
            if (!takeaways.length) {
              return html`<div class="meal-sub">No takeaway / eating out options yet. Add them in the Dishes tab.</div>`;
            }
            return html`
              <div class="action-bar" style="margin-bottom: 8px; flex-direction: column; align-items: flex-start; gap: 4px;">
                <label style="font-size: 0.82rem; display: flex; align-items: center; gap: 6px;">
                  <input
                    type="checkbox"
                    .checked=${this._takeawayAsUnplanned}
                    @change=${(e: Event) =>
                      (this._takeawayAsUnplanned = (e.target as HTMLInputElement).checked)}
                  />
                  Unplanned substitution (log instead of replacing plan)
                </label>
                ${this._takeawayAsUnplanned
                  ? html`
                      <label style="font-size: 0.82rem; display: flex; align-items: center; gap: 6px; margin-left: 18px;">
                        <input
                          type="checkbox"
                          .checked=${this._bumpToTomorrow}
                          @change=${(e: Event) =>
                            (this._bumpToTomorrow = (e.target as HTMLInputElement).checked)}
                        />
                        Bump planned meal (${currentTitle}) to next available day
                      </label>
                    `
                  : nothing}
              </div>
              <div class="chip-picker" style="margin-bottom: 12px;">
                ${takeaways.map(
                  (t) => html`
                    <button
                      class="pick-chip"
                      style="text-transform: none;"
                      @click=${() => this._pickTakeawayForSelectedDay(t)}
                    >
                      ${t.name}
                    </button>
                  `
                )}
              </div>
            `;
          })()}

          <div class="section-title">Swap With Another Day</div>
          <div class="search-row">
            <select
              class="select"
              style="flex: 1;"
              .value=${this._swapTargetDate}
              @change=${(e: Event) =>
                (this._swapTargetDate = (e.target as HTMLSelectElement).value)}
            >
              <option value="">Choose a day to swap with...</option>
              ${otherDates.map((d) => {
                const h = this._formatDateHeading(d);
                const t = this._entryDisplayTitle(snap.entries[d], dishes) || "Unplanned";
                return html`<option value=${d}>${h.weekday} ${h.shortDate} — ${t}</option>`;
              })}
            </select>
            <button
              class="btn btn-sm btn-primary"
              ?disabled=${!this._swapTargetDate}
              @click=${() => this._swapSelectedWithOther()}
            >
              Swap
            </button>
          </div>

          ${!isFuture
            ? html`
                <div class="section-title">Ate Something Else?</div>
                <div class="search-row" style="margin-bottom: 6px;">
                  <input
                    class="input"
                    style="flex: 1;"
                    placeholder="e.g. Takeaway, Eating out..."
                    .value=${this._actualCustomText}
                    @input=${(e: Event) =>
                      (this._actualCustomText = (e.target as HTMLInputElement).value)}
                  />
                  <button
                    class="btn btn-sm btn-primary"
                    ?disabled=${!this._actualCustomText.trim()}
                    @click=${() => this._logDifferentMeal()}
                  >
                    Log
                  </button>
                </div>
                <label style="font-size: 0.82rem; display: flex; align-items: center; gap: 6px; margin-bottom: 12px;">
                  <input
                    type="checkbox"
                    .checked=${this._bumpToTomorrow}
                    @change=${(e: Event) =>
                      (this._bumpToTomorrow = (e.target as HTMLInputElement).checked)}
                  />
                  Bump planned meal (${currentTitle}) to next available day
                </label>
              `
            : nothing}

          <div class="section-title">Or Set Custom Planned Meal</div>
          <div class="search-row">
            <input
              class="input"
              style="flex: 1;"
              placeholder="Custom meal title..."
              .value=${this._customMealText}
              @input=${(e: Event) =>
                (this._customMealText = (e.target as HTMLInputElement).value)}
            />
            <button
              class="btn btn-sm"
              ?disabled=${!this._customMealText.trim()}
              @click=${() => this._setCustomMeal()}
            >
              Set
            </button>
          </div>
        </div>
      </div>
    `;
  }

  private _renderDishModal() {
    const dish = this._editingDish!;
    return html`
      <div class="backdrop" @click=${() => (this._editingDish = null)}>
        <div class="modal" @click=${(e: Event) => e.stopPropagation()}>
          <div class="modal-header">
            <h2 class="modal-title">${this._isNewDish ? "Add Dish" : "Edit Dish"}</h2>
            <button class="btn btn-sm" @click=${() => (this._editingDish = null)}>Close</button>
          </div>

          <div class="field">
            <label>Dish Name</label>
            <input
              class="input"
              style="width: 100%;"
              placeholder="e.g. Steak & Chips"
              .value=${dish.name}
              @input=${(e: Event) =>
                (this._editingDish = { ...dish, name: (e.target as HTMLInputElement).value })}
            />
          </div>

          <div class="field">
            <label>Category</label>
            <div class="chip-picker">
              <button
                class="pick-chip ${dish.category !== "takeaway" ? "selected" : ""}"
                style="text-transform: none;"
                @click=${() => (this._editingDish = { ...dish, category: "home" })}
              >
                Home Cooked (in rotation)
              </button>
              <button
                class="pick-chip ${dish.category === "takeaway" ? "selected" : ""}"
                style="text-transform: none;"
                @click=${() => (this._editingDish = { ...dish, category: "takeaway" })}
              >
                Takeaway / Eating Out (manual only)
              </button>
            </div>
          </div>

          <div class="field">
            <label>Protein / Meat (avoided back-to-back)</label>
            <div class="chip-picker">
              ${PROTEIN_OPTIONS.map(
                (p) => html`
                  <button
                    class="pick-chip ${dish.proteins.includes(p) ? "selected" : ""}"
                    @click=${() =>
                      (this._editingDish = {
                        ...dish,
                        proteins: this._toggleChip(dish.proteins, p, true),
                      })}
                  >
                    ${p}
                  </button>
                `
              )}
            </div>
          </div>

          <div class="field">
            <label>Starch / Carb (avoided back-to-back)</label>
            <div class="chip-picker">
              ${STARCH_OPTIONS.map(
                (s) => html`
                  <button
                    class="pick-chip ${dish.starches.includes(s) ? "selected" : ""}"
                    @click=${() =>
                      (this._editingDish = {
                        ...dish,
                        starches: this._toggleChip(dish.starches, s, true),
                      })}
                  >
                    ${s}
                  </button>
                `
              )}
            </div>
          </div>

          <div class="field">
            <label>Drink (multi-choice, optional)</label>
            <div class="chip-picker">
              ${DRINK_OPTIONS.map(
                (dr) => html`
                  <button
                    class="pick-chip ${(dish.drinks ?? []).includes(dr) ? "selected" : ""}"
                    style="text-transform: none;"
                    @click=${() =>
                      (this._editingDish = {
                        ...dish,
                        drinks: this._toggleDrink(dish.drinks ?? [], dr),
                      })}
                  >
                    ${dr}
                  </button>
                `
              )}
            </div>
          </div>

          ${dish.category !== "takeaway"
            ? html`
                <div class="field">
                  <label>Allowed Days</label>
                  <div class="chip-picker" style="margin-bottom: 8px;">
                    ${WEEKDAY_SHORT.map(
                      (label, wd) => html`
                        <button
                          class="pick-chip ${dish.allowed_days.includes(wd) ? "selected" : ""}"
                          @click=${() =>
                            (this._editingDish = {
                              ...dish,
                              allowed_days: this._toggleAllowedDay(dish.allowed_days, wd),
                            })}
                        >
                          ${label}
                        </button>
                      `
                    )}
                    <button
                      class="pick-chip ${dish.allow_bank_holidays ? "selected" : ""}"
                      style="text-transform: none;"
                      @click=${() =>
                        (this._editingDish = {
                          ...dish,
                          allow_bank_holidays: !dish.allow_bank_holidays,
                        })}
                    >
                      Bank Hol
                    </button>
                  </div>
                  <div class="action-bar" style="margin-bottom: 0;">
                    <button
                      class="btn btn-sm"
                      @click=${() =>
                        (this._editingDish = { ...dish, allowed_days: [1, 2, 3, 4] })}
                    >
                      Tue–Fri
                    </button>
                    <button
                      class="btn btn-sm"
                      @click=${() =>
                        (this._editingDish = { ...dish, allowed_days: [4, 5] })}
                    >
                      Fri–Sat
                    </button>
                    <button
                      class="btn btn-sm"
                      @click=${() =>
                        (this._editingDish = { ...dish, allowed_days: [6] })}
                    >
                      Sun
                    </button>
                    <button
                      class="btn btn-sm"
                      @click=${() =>
                        (this._editingDish = { ...dish, allowed_days: [0, 1, 2, 3, 4, 5, 6] })}
                    >
                      Every day
                    </button>
                  </div>
                </div>

                <div class="field">
                  <label style="display: flex; align-items: center; gap: 8px; cursor: pointer; color: var(--primary-text-color, #fff);">
                    <input
                      type="checkbox"
                      .checked=${dish.is_wildcard}
                      @change=${(e: Event) =>
                        (this._editingDish = {
                          ...dish,
                          is_wildcard: (e.target as HTMLInputElement).checked,
                        })}
                    />
                    Wildcard dish (e.g. Random / Cookbook — limited per week)
                  </label>
                </div>
              `
            : nothing}

          <div class="field">
            <label style="display: flex; align-items: center; gap: 8px; cursor: pointer; color: var(--primary-text-color, #fff);">
              <input
                type="checkbox"
                .checked=${dish.active}
                @change=${(e: Event) =>
                  (this._editingDish = {
                    ...dish,
                    active: (e.target as HTMLInputElement).checked,
                  })}
              />
              Active (untick for non-rota without deleting)
            </label>
          </div>

          <div class="field">
            <label>Notes (optional)</label>
            <input
              class="input"
              style="width: 100%;"
              placeholder="Optional prep note..."
              .value=${dish.notes}
              @input=${(e: Event) =>
                (this._editingDish = { ...dish, notes: (e.target as HTMLInputElement).value })}
            />
          </div>

          <div class="action-bar" style="justify-content: space-between; margin-top: 16px;">
            <div style="display: flex; gap: 8px;">
              ${!this._isNewDish
                ? html`
                    <button class="btn btn-danger" @click=${() => this._deleteEditingDish()}>
                      Delete
                    </button>
                    <button class="btn" @click=${() => this._cloneEditingDish()}>
                      Clone
                    </button>
                  `
                : nothing}
            </div>
            <button
              class="btn btn-primary"
              ?disabled=${!dish.name.trim()}
              @click=${() => this._saveEditingDish()}
            >
              Save Dish
            </button>
          </div>
        </div>
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "meal-planner-panel": MealPlannerPanel;
  }
}
