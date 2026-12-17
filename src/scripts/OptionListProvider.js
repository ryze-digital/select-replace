import { ReduceFunctionCalls } from "@ryze-digital/js-utilities";
import { SearchProvider } from "./SearchProvider.js";

export class OptionListProvider {
    /**
     * @type {HTMLDivElement}
     */
    #fakeSelect;

    /**
     * @type {HTMLDivElement}
     */
    #optionList = null;

    /**
     * @type {HTMLDivElement}
     */
    #optionListContainer = null;

    /**
     * @type {SearchProvider}
     */
    #searchProvider;

    /**
     * @type {boolean}
     */
    #optionListCreated = false;

    /**
     * @type {boolean}
     */
    #visible = false;

    /**
     * @type {Function}
     */
    #clickCallback;

    /**
     * @type {object}
     */
    #observer;

    /**
     * @type {HTMLDivElement|null}
     */
    #activeOption = null;

    /**
     * @param {object} options
     * @param {HTMLDivElement} fakeSelect
     * @param {Function} clickCallback
     * @param {object} observer
     */
    constructor(options, fakeSelect, clickCallback, observer) {
        this.options = options;
        this.#fakeSelect = fakeSelect;
        this.#clickCallback = clickCallback;
        this.#observer = observer;
        this.#searchProvider = new SearchProvider(options, this.#activateFirstOptionIfActiveOptionHidden);
    }

    /**
     * @returns {boolean}
     */
    get optionListCreated() {
        return this.#optionListCreated;
    }

    /**
     * @returns {HTMLDivElement}
     */
    get optionList() {
        return this.#optionList;
    }

    /**
     * @returns {string}
     */
    get listboxId() {
        return `${this.options.el.id}-listbox`;
    }

    /**
     * @returns {HTMLInputElement|null}
     */
    get searchInput() {
        return this.#searchProvider.searchInput;
    }

    /**
     * @returns {boolean}
     */
    get visible() {
        return this.#visible;
    }

    /**
     * @returns {HTMLDivElement|null}
     */
    get activeOption() {
        return this.#activeOption;
    }

    /**
     * @returns {HTMLDivElement[]}
     */
    get visibleEnabledOptions() {
        if (this.#optionList === null) {
            return [];
        }

        return Array.from(this.#optionList.querySelectorAll('[role="option"]:not([hidden])')).filter((optionEl) => {
            return optionEl.classList.contains(this.options.classes.disabled) === false;
        });
    }

    #createOptionList() {
        this.#optionListContainer = document.createElement("div");
        this.#optionListContainer.classList.add(this.options.classes.optionList);
        this.#optionListContainer.style.display = "none";
        this.#optionListContainer.dataset.id = this.options.el.id;
        this.#optionListContainer.addEventListener("click", this.#clickCallback);
        this.#optionListContainer.addEventListener("mousedown", this.#preventFocusLossOnOptionClick);

        this.#optionList = document.createElement("div");
        this.#optionList.id = this.listboxId;
        this.#optionList.setAttribute("role", "listbox");
        this.#copyAccessibleNameFromFakeSelect(this.#optionList);

        if (this.options.el.multiple) {
            this.#optionList.setAttribute("aria-multiselectable", "true");
        }

        this.#fakeSelect.setAttribute("aria-controls", this.listboxId);

        this.#optionListContainer.append(this.#optionList);
        this.#searchProvider.createSearchElements(this.#optionListContainer, this.#optionList);

        this.#optionListCreated = true;
        this.options.optionList.appendTo.append(this.#optionListContainer);
    }

    /**
     * @param {HTMLDivElement} el
     */
    #copyAccessibleNameFromFakeSelect(el) {
        ["aria-labelledby", "aria-label"].forEach((attribute) => {
            if (this.#fakeSelect.hasAttribute(attribute)) {
                el.setAttribute(attribute, this.#fakeSelect.getAttribute(attribute));
            }
        });
    }

    syncOptions() {
        const previousActiveId = this.#activeOption?.id ?? null;

        this.#optionList.innerHTML = "";

        Array.from(this.options.el.children).forEach((child) => {
            if (child.tagName === "OPTGROUP") {
                this.#optionList.append(this.#createOptGroupElement(child));
            } else if (child.tagName === "OPTION") {
                this.#optionList.append(this.#createOptionElement(child));
            }
        });

        this.#searchProvider.applyFilter();

        this.#activeOption = null;
        this.setActiveOption(
            previousActiveId === null ? null : this.#optionList.querySelector(`[id="${previousActiveId}"]`),
            false,
        );
    }

    /**
     * @param {HTMLOptGroupElement} optgroup
     * @returns {HTMLDivElement}
     */
    #createOptGroupElement(optgroup) {
        const optgroupEl = document.createElement("div");

        optgroupEl.classList.add(this.options.classes.optgroup);
        optgroupEl.classList.toggle(this.options.classes.disabled, optgroup.disabled);
        optgroupEl.setAttribute("role", "group");
        optgroupEl.setAttribute("aria-label", optgroup.label);

        const labelEl = document.createElement("div");

        labelEl.classList.add("label");
        labelEl.classList.toggle(this.options.classes.disabled, optgroup.disabled);
        labelEl.textContent = optgroup.label;
        labelEl.dataset.optgroupLabel = "true";

        optgroupEl.append(labelEl);

        optgroup.querySelectorAll("option").forEach((option) => {
            optgroupEl.append(this.#createOptionElement(option, optgroup.disabled));
        });

        return optgroupEl;
    }

    /**
     * @param {HTMLOptionElement} option
     * @param {boolean} [parentDisabled]
     * @returns {HTMLDivElement}
     */
    #createOptionElement(option, parentDisabled = false) {
        const optionEl = document.createElement("div");

        optionEl.id = `${this.options.el.id}-option-${option.index}`;
        optionEl.textContent = option.text;
        optionEl.setAttribute("role", "option");
        optionEl.setAttribute("aria-selected", option.selected ? "true" : "false");
        this.#copyDataAttributes(option, optionEl);
        optionEl.dataset.value = option.value;
        optionEl.dataset.index = String(option.index);
        optionEl.classList.toggle(this.options.classes.disabled, option.disabled || parentDisabled);

        return optionEl;
    }

    /**
     * @param {HTMLOptionElement} option
     * @param {HTMLDivElement} optionEl
     */
    #copyDataAttributes(option, optionEl) {
        Object.entries(option.dataset).forEach(([key, value]) => {
            optionEl.dataset[key] = value;
        });
    }

    /**
     * @param {boolean} [focusSearch]
     */
    show(focusSearch = false) {
        if (this.optionListCreated === false) {
            this.#createOptionList();
            this.syncOptions();
            this.#observer.observe(this.options.el, {
                attributes: true,
                childList: true,
                subtree: true,
            });
        }

        this.updatePosition();
        this.#optionListContainer.style.display = "block";
        this.#fakeSelect.setAttribute("aria-expanded", "true");
        this.#visible = true;

        document.addEventListener("click", this.#handleOutsideClick);
        window.addEventListener("resize", this.#handleResize);

        if (focusSearch === true && this.#searchProvider.searchInput !== null) {
            this.#searchProvider.searchInput.focus();
        }
    }

    hide() {
        if (this.optionListCreated === false) {
            return;
        }

        this.#optionListContainer.style.display = "none";
        this.#fakeSelect.setAttribute("aria-expanded", "false");
        this.#visible = false;
        this.setActiveOption(null);

        document.removeEventListener("click", this.#handleOutsideClick);
        window.removeEventListener("resize", this.#handleResize);
    }

    /**
     * @param {HTMLDivElement|null} optionEl
     * @param {boolean} [scrollIntoView]
     */
    setActiveOption(optionEl, scrollIntoView = true) {
        if (this.#activeOption === optionEl) {
            return;
        }

        this.#activeOption?.classList.remove(this.options.classes.active);
        this.#activeOption = optionEl;

        if (optionEl !== null) {
            optionEl.classList.add(this.options.classes.active);

            if (scrollIntoView) {
                optionEl.scrollIntoView?.({ block: "nearest" });
            }
        }

        [this.#fakeSelect, this.searchInput].forEach((combobox) => {
            if (combobox === null) {
                return;
            }

            if (optionEl === null) {
                combobox.removeAttribute("aria-activedescendant");
            } else {
                combobox.setAttribute("aria-activedescendant", optionEl.id);
            }
        });
    }

    activateFirstOption() {
        this.setActiveOption(this.visibleEnabledOptions[0] ?? null);
    }

    activateLastOption() {
        this.setActiveOption(this.visibleEnabledOptions.at(-1) ?? null);
    }

    activateSelectedOrFirstOption() {
        const options = this.visibleEnabledOptions;
        const selectedOption = options.find((optionEl) => {
            return optionEl.getAttribute("aria-selected") === "true";
        });

        this.setActiveOption(selectedOption ?? options[0] ?? null);
    }

    /**
     * @param {number} delta
     */
    moveActiveOption(delta) {
        const options = this.visibleEnabledOptions;

        if (options.length === 0) {
            return;
        }

        const currentIndex = options.indexOf(this.#activeOption);

        if (currentIndex === -1) {
            this.activateSelectedOrFirstOption();

            return;
        }

        this.setActiveOption(options[Math.min(Math.max(currentIndex + delta, 0), options.length - 1)]);
    }

    /**
     * @param {string} prefix
     * @param {boolean} [skipActiveOption]
     */
    activateOptionByPrefix(prefix, skipActiveOption = false) {
        const options = this.visibleEnabledOptions;

        if (options.length === 0) {
            return;
        }

        const startIndex = skipActiveOption ? options.indexOf(this.#activeOption) + 1 : 0;

        for (let offset = 0; offset < options.length; offset += 1) {
            const candidate = options[(startIndex + offset) % options.length];

            if (candidate.textContent.trim().toLowerCase().startsWith(prefix)) {
                this.setActiveOption(candidate);

                return;
            }
        }
    }

    updatePosition() {
        const { top, left, width } = this.#getPositions();

        Object.assign(this.#optionListContainer.style, {
            top,
            left,
        });

        if (this.options.optionList.calcWidth === true) {
            this.#optionListContainer.style.width = width;
        }
    }

    resetFilter() {
        this.#searchProvider.reset();
        this.#searchProvider.applyFilter();
    }

    destroy() {
        document.removeEventListener("click", this.#handleOutsideClick);
        window.removeEventListener("resize", this.#handleResize);

        this.#optionListContainer?.remove();
    }

    /**
     * @param {HTMLElement} fakeOptionEl
     * @returns {HTMLOptionElement|null}
     */
    resolveRealOption(fakeOptionEl) {
        const optionIndex = Number(fakeOptionEl.dataset.index);

        if (Number.isNaN(optionIndex)) {
            return null;
        }

        return this.options.el.querySelectorAll("option")[optionIndex] ?? null;
    }

    #activateFirstOptionIfActiveOptionHidden = () => {
        if (this.#activeOption !== null && this.visibleEnabledOptions.includes(this.#activeOption)) {
            return;
        }

        this.activateFirstOption();
    };

    /**
     * @returns {object}
     */
    #getPositions() {
        const fakeSelectRect = this.#fakeSelect.getBoundingClientRect();
        const appendTargetRect = this.options.optionList.appendTo.getBoundingClientRect();

        const top = fakeSelectRect.top - appendTargetRect.top + fakeSelectRect.height;
        const left = fakeSelectRect.left - appendTargetRect.left;

        return {
            top: `${top}px`,
            left: `${left}px`,
            width: `${fakeSelectRect.width}px`,
        };
    }

    /**
     * @param {object} event
     */
    #handleOutsideClick = (event) => {
        const target = event.composedPath()[0];

        if (
            target.closest(`.${this.options.classes.fakeSelect}`) === this.#fakeSelect ||
            this.#isRealSelectOrItsLabel(target)
        ) {
            return;
        }

        if (target.closest(`.${this.options.classes.optionList}`) === null && this.#visible === true) {
            this.hide();
        }
    };

    /**
     * @param {Element} target
     * @returns {boolean}
     */
    #isRealSelectOrItsLabel(target) {
        if (target === this.options.el) {
            return true;
        }

        const label = target.closest("label");

        return label !== null && Array.from(this.options.el.labels ?? []).includes(label);
    }

    #handleResize = ReduceFunctionCalls.throttle(() => {
        this.updatePosition();
    });

    /**
     * @param {MouseEvent} event
     */
    #preventFocusLossOnOptionClick = (event) => {
        if (event.target.closest("[data-value]") !== null) {
            event.preventDefault();
        }
    };
}
