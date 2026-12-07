import { Base } from "@ryze-digital/js-utilities";
import { OptionListProvider } from "./OptionListProvider.js";
import { PlaceholderProvider } from "./PlaceholderProvider.js";
import { ComboboxController } from "./ComboboxController.js";

let instanceCounter = 0;

export class SelectReplace extends Base {
    /**
     * @type {HTMLDivElement}
     */
    #fakeSelect = null;

    /**
     * @type {OptionListProvider}
     */
    #optionListProvider;

    /**
     * @type {PlaceholderProvider}
     */
    #placeholderProvider;

    /**
     * @type {object}
     */
    #observer;

    /**
     * @type {ComboboxController}
     */
    #comboboxController;

    /**
     * @param {object} options
     * @param {HTMLSelectElement} [options.el]
     */
    constructor(options = {}) {
        super(
            {
                el: document.querySelector("select"),
                optionList: {
                    calcWidth: true,
                    appendTo: document.body,
                },
                classes: {
                    fakeSelect: "select-replace",
                    placeholder: "placeholder",
                    optionList: "option-list",
                    optgroup: "option-list-group",
                    searchInput: "option-list-search",
                    noResults: "option-list-empty",
                    hideSelect: "visually-hidden",
                    focussed: "has-focus",
                    active: "active",
                    disabled: "disabled",
                },
                labels: {
                    selectedOptions: "selected",
                    searchPlaceholder: "Search options",
                    searchNoResults: "No results found",
                },
                search: false,
                openOnFocus: true,
            },
            options,
        );

        if (this.isMultiple && typeof this.options.el.dataset.placeholder === "undefined") {
            console.error(`Select with id="${this.options.el.id}" is missing data-placeholder`);
        }
    }

    init() {
        this.#ensureSelectHasId();
        this.#replaceSelect();

        this.#placeholderProvider = new PlaceholderProvider(this.options, this.#fakeSelect, this.selectedCount);

        this.#placeholderProvider.createPlaceholder();

        this.bindFormReset();

        this.#observer = new MutationObserver(this.update);

        this.#optionListProvider = new OptionListProvider(
            this.options,
            this.#fakeSelect,
            this.#handleOptionListClick,
            this.#observer,
        );

        this.#comboboxController = new ComboboxController(
            this.options,
            this.#fakeSelect,
            this.#optionListProvider,
            this.#selectOrToggleOption,
        );

        this.on(this.options.el, "change", this.#handleRealSelectChange);
    }

    /**
     * @fires SelectReplace#beforeDestroy
     * @fires SelectReplace#afterDestroy
     */
    destroy() {
        /**
         * @event SelectReplace#beforeDestroy
         */
        this.emitEvent("beforeDestroy");

        this.offAll();
        this.#observer?.disconnect();
        this.#optionListProvider?.destroy();
        this.#comboboxController?.destroy();

        this.#fakeSelect.remove();
        this.options.el.classList.remove(this.options.classes.hideSelect);
        this.options.el.removeAttribute("tabindex");
        this.options.el.removeAttribute("aria-hidden");

        /**
         * @event SelectReplace#afterDestroy
         */
        this.emitEvent("afterDestroy");
    }

    update = () => {
        this.#applyDisabledState();

        if (this.#optionListProvider.optionListCreated === true && this.isDisabled === false) {
            this.#optionListProvider.syncOptions();
        }

        if (this.isMultiple) {
            this.#placeholderProvider.refreshSelectedCount(this.selectedCount);
        } else {
            this.#placeholderProvider.placeholder = this.options.el.querySelector("option:checked")?.textContent ?? "";
        }
    };

    reposition() {
        if (this.#optionListProvider.optionListCreated === false || this.isDisabled) {
            return;
        }

        this.#optionListProvider.updatePosition();
    }

    /**
     * @returns {number}
     */
    get selectedCount() {
        return this.options.el.querySelectorAll("option:checked").length;
    }

    /**
     * @returns {boolean}
     */
    get isMultiple() {
        return this.options.el.multiple;
    }

    /**
     * @returns {boolean}
     */
    get isDisabled() {
        return this.options.el.disabled;
    }

    #ensureSelectHasId() {
        if (this.options.el.id !== "") {
            return;
        }

        instanceCounter += 1;
        this.options.el.id = `select-replace-${instanceCounter}`;
    }

    #replaceSelect() {
        this.#fakeSelect = document.createElement("div");
        this.#fakeSelect.classList.add(this.options.classes.fakeSelect);
        this.#fakeSelect.setAttribute("role", "combobox");
        this.#fakeSelect.setAttribute("aria-haspopup", "listbox");
        this.#fakeSelect.setAttribute("aria-expanded", "false");
        this.#copyAccessibleNameFromRealSelect();

        if (this.options.el.required) {
            this.#fakeSelect.setAttribute("aria-required", "true");
        }

        this.#applyDisabledState();

        this.options.el.after(this.#fakeSelect);
        this.options.el.classList.add(this.options.classes.hideSelect);
        this.options.el.tabIndex = -1;
        this.options.el.setAttribute("aria-hidden", "true");
    }

    #copyAccessibleNameFromRealSelect() {
        const label = this.options.el.labels?.[0] ?? null;

        if (label !== null) {
            if (label.id === "") {
                label.id = `${this.options.el.id}-label`;
            }

            this.#fakeSelect.setAttribute("aria-labelledby", label.id);

            return;
        }

        ["aria-labelledby", "aria-label"].forEach((attribute) => {
            if (this.options.el.hasAttribute(attribute)) {
                this.#fakeSelect.setAttribute(attribute, this.options.el.getAttribute(attribute));
            }
        });
    }

    #applyDisabledState() {
        this.#fakeSelect.classList.toggle(this.options.classes.disabled, this.isDisabled);
        this.#fakeSelect.tabIndex = this.isDisabled ? -1 : 0;

        if (this.isDisabled) {
            this.#fakeSelect.setAttribute("aria-disabled", "true");
        } else {
            this.#fakeSelect.removeAttribute("aria-disabled");
        }
    }

    /**
     * @param {object} event
     */
    #handleOptionListClick = (event) => {
        const clickedOption = event.target.closest("[data-value]");

        if (clickedOption === null) {
            return;
        }

        this.#selectOrToggleOption(clickedOption);
    };

    /**
     * @param {HTMLDivElement} fakeOption
     */
    #selectOrToggleOption = (fakeOption) => {
        if (fakeOption.classList.contains(this.options.classes.disabled)) {
            return;
        }

        const realOption = this.#optionListProvider.resolveRealOption(fakeOption);

        if (realOption === null) {
            return;
        }

        if (this.isMultiple) {
            this.#setSelectionState(realOption, fakeOption, !realOption.selected);
            this.#placeholderProvider.refreshSelectedCount(this.selectedCount);
            this.options.el.dispatchEvent(new Event("change", { bubbles: true }));

            return;
        }

        const hasChanged = realOption.selected === false;

        if (hasChanged) {
            this.#setSelectionState(
                this.options.el.querySelector("option:checked"),
                this.#optionListProvider.optionList.querySelector('[aria-selected="true"]'),
                false,
            );
            this.#setSelectionState(realOption, fakeOption, true);
            this.#placeholderProvider.placeholder = fakeOption.textContent;
        }

        this.#optionListProvider.resetFilter();
        this.#optionListProvider.hide();

        if (hasChanged) {
            this.options.el.dispatchEvent(new Event("change", { bubbles: true }));
        }
    };

    #handleRealSelectChange = () => {
        if (this.#optionListProvider.optionListCreated === false) {
            this.update();

            return;
        }

        const realOptions = this.options.el.querySelectorAll("option:checked");
        const fakeOptions = this.#optionListProvider.optionList.querySelectorAll('[aria-selected="true"]');

        fakeOptions.forEach((fakeOption) => {
            this.#setSelectionState(null, fakeOption, false);
        });

        this.options.el.querySelectorAll("option").forEach((realOption, optionIndex) => {
            if (realOption.selected === false) {
                return;
            }

            const fakeOption = this.#optionListProvider.optionList.querySelector(`[data-index="${optionIndex}"]`);

            this.#setSelectionState(null, fakeOption, true);
        });

        if (this.isMultiple) {
            this.#placeholderProvider.refreshSelectedCount(realOptions.length);
        } else {
            this.#placeholderProvider.placeholder = realOptions[0]?.textContent ?? "";
        }
    };

    /**
     * @param {HTMLOptionElement|null} realOption
     * @param {HTMLDivElement|null} fakeOption
     * @param {boolean} selected
     */
    #setSelectionState(realOption, fakeOption, selected) {
        if (realOption !== null) {
            realOption.selected = selected;
        }

        if (fakeOption !== null) {
            fakeOption.setAttribute("aria-selected", selected ? "true" : "false");
        }
    }

    bindFormReset() {
        const form = this.options.el.closest("form");

        if (form === null) {
            return;
        }

        this.on(form, "reset", () => {
            window.setTimeout(this.update, 0);
        });
    }
}
