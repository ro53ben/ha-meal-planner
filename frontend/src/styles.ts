import { css } from "lit";

export const panelStyles = css`
  :host {
    display: block;
    min-height: 100vh;
    background: var(--primary-background-color, #111);
    color: var(--primary-text-color, #fff);
    font-family: var(--paper-font-body1_-_font-family, Roboto, system-ui, sans-serif);
    box-sizing: border-box;
  }

  * {
    box-sizing: border-box;
  }

  /* Top app bar */
  .topbar {
    position: sticky;
    top: 0;
    z-index: 20;
    background: var(--app-header-background-color, var(--primary-color, #03a9f4));
    color: var(--app-header-text-color, #fff);
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.18);
  }

  .topbar-row {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px 12px;
    min-height: 56px;
  }

  .topbar-title {
    font-size: 1.2rem;
    font-weight: 500;
    flex: 1;
    margin: 0;
  }

  .icon-btn {
    background: transparent;
    border: none;
    color: inherit;
    width: 40px;
    height: 40px;
    border-radius: 50%;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    opacity: 0.88;
    transition: background 0.15s, opacity 0.15s;
  }

  .icon-btn:hover,
  .icon-btn.active {
    background: rgba(255, 255, 255, 0.16);
    opacity: 1;
  }

  .tabs {
    display: flex;
    border-top: 1px solid rgba(255, 255, 255, 0.12);
  }

  .tab {
    flex: 1;
    background: transparent;
    border: none;
    border-bottom: 3px solid transparent;
    color: inherit;
    opacity: 0.78;
    font-size: 0.9rem;
    font-weight: 500;
    padding: 10px 8px;
    cursor: pointer;
    transition: opacity 0.15s, border-color 0.15s;
  }

  .tab.active {
    opacity: 1;
    border-bottom-color: currentColor;
  }

  .container {
    max-width: 820px;
    margin: 0 auto;
    padding: 14px 12px 84px;
  }

  /* Action bars & buttons */
  .action-bar {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-bottom: 14px;
  }

  .btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    border: 1px solid var(--divider-color, rgba(255, 255, 255, 0.16));
    background: var(--card-background-color, #1e1e1e);
    color: var(--primary-text-color, #fff);
    border-radius: 10px;
    padding: 9px 13px;
    font-size: 0.875rem;
    font-weight: 500;
    cursor: pointer;
    transition: background 0.15s, transform 0.08s;
  }

  .btn:active {
    transform: scale(0.98);
  }

  .btn:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  .btn-primary {
    background: var(--primary-color, #03a9f4);
    border-color: var(--primary-color, #03a9f4);
    color: #fff;
  }

  .btn-danger {
    color: var(--error-color, #ef5350);
    border-color: var(--error-color, #ef5350);
  }

  .btn-sm {
    padding: 5px 10px;
    font-size: 0.8rem;
    border-radius: 8px;
  }

  /* Cards */
  .card {
    background: var(--card-background-color, #1e1e1e);
    border: 1px solid var(--divider-color, rgba(255, 255, 255, 0.1));
    border-radius: 14px;
    padding: 13px 14px;
    margin-bottom: 10px;
  }

  .day-card {
    cursor: pointer;
    transition: border-color 0.15s;
  }

  .day-card:hover {
    border-color: var(--primary-color, #03a9f4);
  }

  .day-card.today {
    border-color: var(--primary-color, #03a9f4);
    box-shadow: 0 0 0 1px var(--primary-color, #03a9f4);
  }

  .day-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 6px;
  }

  .day-label {
    font-size: 0.82rem;
    color: var(--secondary-text-color, #aaa);
    font-weight: 500;
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .meal-title {
    font-size: 1.08rem;
    font-weight: 600;
    margin: 0 0 6px;
  }

  .meal-title.unplanned {
    color: var(--secondary-text-color, #999);
    font-style: italic;
    font-weight: 400;
  }

  .meal-sub {
    font-size: 0.8rem;
    color: var(--secondary-text-color, #aaa);
    margin-bottom: 6px;
  }

  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  .chip {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-size: 0.75rem;
    padding: 2px 8px;
    border-radius: 999px;
    background: rgba(127, 127, 127, 0.16);
    color: var(--primary-text-color, #fff);
  }

  .chip-primary {
    background: var(--primary-color, #03a9f4);
    color: #fff;
  }

  .chip-ok {
    background: rgba(76, 175, 80, 0.22);
    color: var(--success-color, #66bb6a);
  }

  .chip-warn {
    background: rgba(255, 167, 38, 0.22);
    color: var(--warning-color, #ffa726);
  }

  .chip-muted {
    color: var(--secondary-text-color, #aaa);
  }

  /* Dishes list */
  .search-row {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-bottom: 12px;
  }

  .input,
  .select {
    background: var(--card-background-color, #1e1e1e);
    color: var(--primary-text-color, #fff);
    border: 1px solid var(--divider-color, rgba(255, 255, 255, 0.2));
    border-radius: 10px;
    padding: 9px 12px;
    font-size: 0.9rem;
    font-family: inherit;
  }

  .input:focus,
  .select:focus {
    outline: none;
    border-color: var(--primary-color, #03a9f4);
  }

  .dish-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }

  .dish-info {
    flex: 1;
    min-width: 0;
  }

  .dish-row.resting {
    opacity: 0.58;
  }

  /* Toggle switch */
  .switch {
    position: relative;
    display: inline-block;
    width: 44px;
    height: 24px;
    flex-shrink: 0;
  }

  .switch input {
    opacity: 0;
    width: 0;
    height: 0;
  }

  .slider {
    position: absolute;
    inset: 0;
    cursor: pointer;
    background: rgba(127, 127, 127, 0.4);
    border-radius: 999px;
    transition: background 0.2s;
  }

  .slider::before {
    content: "";
    position: absolute;
    height: 18px;
    width: 18px;
    left: 3px;
    bottom: 3px;
    background: #fff;
    border-radius: 50%;
    transition: transform 0.2s;
  }

  .switch input:checked + .slider {
    background: var(--primary-color, #03a9f4);
  }

  .switch input:checked + .slider::before {
    transform: translateX(20px);
  }

  /* Modal / bottom sheet */
  .backdrop {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.6);
    z-index: 50;
    display: flex;
    align-items: flex-end;
    justify-content: center;
    padding: 12px;
  }

  @media (min-width: 640px) {
    .backdrop {
      align-items: center;
    }
  }

  .modal {
    background: var(--card-background-color, #1e1e1e);
    color: var(--primary-text-color, #fff);
    border-radius: 18px;
    width: 100%;
    max-width: 540px;
    max-height: 88vh;
    overflow-y: auto;
    padding: 18px 16px;
    box-shadow: 0 12px 32px rgba(0, 0, 0, 0.45);
  }

  .modal-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 14px;
  }

  .modal-title {
    font-size: 1.1rem;
    font-weight: 600;
    margin: 0;
  }

  .field {
    margin-bottom: 14px;
  }

  .field label {
    display: block;
    font-size: 0.82rem;
    color: var(--secondary-text-color, #aaa);
    margin-bottom: 6px;
    font-weight: 500;
  }

  .chip-picker {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  .pick-chip {
    border: 1px solid var(--divider-color, rgba(255, 255, 255, 0.2));
    background: transparent;
    color: var(--primary-text-color, #fff);
    border-radius: 999px;
    padding: 5px 11px;
    font-size: 0.8rem;
    cursor: pointer;
    text-transform: capitalize;
  }

  .pick-chip.selected {
    background: var(--primary-color, #03a9f4);
    border-color: var(--primary-color, #03a9f4);
    color: #fff;
  }

  .suggestion-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 9px 10px;
    border-radius: 10px;
    border: 1px solid var(--divider-color, rgba(255, 255, 255, 0.1));
    margin-bottom: 6px;
    cursor: pointer;
  }

  .suggestion-row:hover {
    border-color: var(--primary-color, #03a9f4);
  }

  .section-title {
    font-size: 0.95rem;
    font-weight: 600;
    margin: 16px 0 8px;
    color: var(--secondary-text-color, #bbb);
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }

  .rule-row {
    display: grid;
    grid-template-columns: 110px 1fr;
    gap: 8px;
    align-items: center;
    margin-bottom: 8px;
  }

  @media (max-width: 500px) {
    .rule-row {
      grid-template-columns: 90px 1fr;
    }
  }

  .toast {
    position: fixed;
    bottom: 20px;
    left: 50%;
    transform: translateX(-50%);
    background: #2e7d32;
    color: #fff;
    padding: 10px 18px;
    border-radius: 999px;
    font-size: 0.875rem;
    font-weight: 500;
    box-shadow: 0 6px 18px rgba(0, 0, 0, 0.35);
    z-index: 100;
  }

  .empty {
    text-align: center;
    padding: 32px 16px;
    color: var(--secondary-text-color, #aaa);
  }
`;
