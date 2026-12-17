import { TypeAhead } from "@ryze-digital/js-utilities";

export class ComboboxController {
    /**
     * @type {HTMLDivElement}
     */
    #fakeSelect;

    /**
     * @type {object}
     */
    #optionListProvider;

    /**
     * @type {Function}
     */
    #selectOption;

    /**
     * @type {TypeAhead}
     */
    #typeAhead = new TypeAhead();

    /**
     * @type {boolean}
     */
    #skipOpenOnNextFocus = false;

    /**
     * @type {boolean}
     */
    #searchInputBound = false;

    /**
     * @param {object} options
     * @param {HTMLDivElement} fakeSelect
     * @param {object} optionListProvider
     * @param {Function} selectOption
     */
    constructor(options, fakeSelect, optionListProvider, selectOption) {
        this.options = options;
        this.#fakeSelect = fakeSelect;
        this.#optionListProvider = optionListProvider;
        this.#selectOption = selectOption;

        this.#fakeSelect.addEventListener("focusin", this.#onFocusIn);
        this.#fakeSelect.addEventListener("focusout", this.#onFocusOut);
        this.#fakeSelect.addEventListener("keydown", this.#onKeydown);
        this.#fakeSelect.addEventListener("mousedown", this.#onMousedown);
        this.#fakeSelect.addEventListener("click", this.#onClick);
        this.options.el.addEventListener("focus", this.#onRealSelectFocus);
    }

    destroy() {
        this.#fakeSelect.removeEventListener("focusin", this.#onFocusIn);
        this.#fakeSelect.removeEventListener("focusout", this.#onFocusOut);
        this.#fakeSelect.removeEventListener("keydown", this.#onKeydown);
        this.#fakeSelect.removeEventListener("mousedown", this.#onMousedown);
        this.#fakeSelect.removeEventListener("click", this.#onClick);
        this.options.el.removeEventListener("focus", this.#onRealSelectFocus);

        const searchInput = this.#optionListProvider.searchInput;

        searchInput?.removeEventListener("keydown", this.#onSearchKeydown);
        searchInput?.removeEventListener("focusout", this.#onSearchFocusOut);

        this.#typeAhead.reset();
    }

    /**
     * @returns {boolean}
     */
    get #isDisabled() {
        return this.options.el.disabled;
    }

    /**
     * @returns {boolean}
     */
    get #isMultiple() {
        return this.options.el.multiple;
    }

    /**
     * @returns {boolean}
     */
    get #isOpen() {
        return this.#optionListProvider.visible;
    }

    #keyHandlers = {
        ArrowDown: (event) => {
            event.preventDefault();

            if (this.#isOpen === false) {
                this.#open({ activateSelectedOption: event.altKey === false });

                return;
            }

            this.#optionListProvider.moveActiveOption(1);
        },
        ArrowUp: (event) => {
            event.preventDefault();

            if (this.#isOpen === false) {
                this.#open();

                return;
            }

            if (event.altKey) {
                this.#commitActiveOption();
                this.#close();

                return;
            }

            this.#optionListProvider.moveActiveOption(-1);
        },
        Home: (event) => {
            event.preventDefault();
            this.#open({ activateSelectedOption: false });
            this.#optionListProvider.activateFirstOption();
        },
        End: (event) => {
            event.preventDefault();
            this.#open({ activateSelectedOption: false });
            this.#optionListProvider.activateLastOption();
        },
        PageUp: (event) => {
            if (this.#isOpen === false) {
                return;
            }

            event.preventDefault();
            this.#optionListProvider.moveActiveOption(-10);
        },
        PageDown: (event) => {
            if (this.#isOpen === false) {
                return;
            }

            event.preventDefault();
            this.#optionListProvider.moveActiveOption(10);
        },
        Enter: (event) => {
            this.#onConfirmKey(event);
        },
        Space: (event) => {
            this.#onConfirmKey(event);
        },
        Escape: (event) => {
            if (this.#isOpen === false) {
                return;
            }

            event.preventDefault();
            this.#close();
        },
        Tab: (event) => {
            if (this.#isOpen === false) {
                return;
            }

            const searchInput = this.#optionListProvider.searchInput;

            if (searchInput !== null) {
                event.preventDefault();
                searchInput.focus();

                return;
            }

            if (this.#isMultiple === false) {
                this.#commitActiveOption();
            }

            this.#close();
        },
    };

    #searchKeyHandlers = {
        ArrowDown: (event) => {
            event.preventDefault();
            this.#optionListProvider.moveActiveOption(1);
        },
        ArrowUp: (event) => {
            event.preventDefault();
            this.#optionListProvider.moveActiveOption(-1);
        },
        Enter: (event) => {
            event.preventDefault();
            this.#commitActiveOption();

            if (this.#isMultiple === false) {
                this.#focusFakeSelect();
            }
        },
        Escape: (event) => {
            event.preventDefault();
            this.#close();
            this.#focusFakeSelect();
        },
        Tab: () => {
            this.#close();
            this.#focusFakeSelect();
        },
    };

    /**
     * @param {FocusEvent} event
     */
    #onFocusIn = (event) => {
        this.#fakeSelect.classList.add(this.options.classes.focussed);

        const skipOpen = this.#skipOpenOnNextFocus;

        this.#skipOpenOnNextFocus = false;

        if (
            skipOpen ||
            this.#isDisabled ||
            this.options.openOnFocus !== true ||
            this.#isInsideOptionList(event.relatedTarget)
        ) {
            return;
        }

        this.#open({ activateSelectedOption: false });
    };

    /**
     * @param {FocusEvent} event
     */
    #onFocusOut = (event) => {
        if (this.#isInsideOptionList(event.relatedTarget)) {
            return;
        }

        this.#fakeSelect.classList.remove(this.options.classes.focussed);
        this.#close();
    };

    /**
     * @param {MouseEvent} event
     */
    #onMousedown = (event) => {
        if (this.#isDisabled) {
            return;
        }

        event.preventDefault();
    };

    #onClick = () => {
        if (this.#isDisabled) {
            return;
        }

        if (this.#fakeSelect.getRootNode().activeElement !== this.#fakeSelect) {
            this.#focusFakeSelect();
        }

        if (this.#isOpen) {
            this.#close();
        } else {
            this.#open({ focusSearchInput: true, activateSelectedOption: false });
        }
    };

    #onRealSelectFocus = () => {
        if (this.#isDisabled) {
            return;
        }

        this.#fakeSelect.focus();
    };

    /**
     * @param {KeyboardEvent} event
     */
    #onKeydown = (event) => {
        if (this.#isDisabled || this.#isComposing(event)) {
            return;
        }

        const key = this.#isSpaceKey(event) ? "Space" : event.key;
        const handler = this.#keyHandlers[key];

        if (handler !== undefined) {
            handler(event);

            return;
        }

        if (this.#isPrintableKey(event)) {
            this.#onPrintableKey(event);
        }
    };

    /**
     * @param {KeyboardEvent} event
     */
    #onSearchKeydown = (event) => {
        if (this.#isComposing(event)) {
            return;
        }

        this.#searchKeyHandlers[event.key]?.(event);
    };

    /**
     * @param {FocusEvent} event
     */
    #onSearchFocusOut = (event) => {
        if (event.relatedTarget === this.#fakeSelect || this.#isInsideOptionList(event.relatedTarget)) {
            return;
        }

        this.#fakeSelect.classList.remove(this.options.classes.focussed);
        this.#close();
    };

    /**
     * @param {KeyboardEvent} event
     */
    #onConfirmKey(event) {
        event.preventDefault();

        if (this.#isOpen === false) {
            this.#open();

            return;
        }

        if (this.#optionListProvider.activeOption === null) {
            this.#close();

            return;
        }

        this.#commitActiveOption();
    }

    /**
     * @param {KeyboardEvent} event
     */
    #onPrintableKey(event) {
        this.#open({ activateSelectedOption: false });

        if (this.#optionListProvider.searchInput !== null) {
            this.#forwardTypedCharacterToSearchInput();

            return;
        }

        event.preventDefault();

        this.#typeAhead.push(event.key);
        this.#activateOptionByTypeAhead();
    }

    #activateOptionByTypeAhead() {
        const options = this.#optionListProvider.visibleEnabledOptions;
        const currentOption = this.#optionListProvider.activeOption ?? this.#optionListProvider.selectedOption;
        const index = this.#typeAhead.findMatch(
            options,
            (optionEl) => {
                return optionEl.textContent;
            },
            options.indexOf(currentOption),
        );

        if (index !== -1) {
            this.#optionListProvider.setActiveOption(options[index]);
        }
    }

    #forwardTypedCharacterToSearchInput() {
        this.#optionListProvider.searchInput.focus();
    }

    /**
     * Keys pressed while an input method editor composes a character (e.g. for Japanese or Chinese) belong to the
     * editor. Safari reports the Enter key confirming the composition after compositionend, but with keyCode 229.
     * @param {KeyboardEvent} event
     * @returns {boolean}
     */
    #isComposing(event) {
        return event.isComposing || event.keyCode === 229;
    }

    /**
     * While the user is typing, a space belongs to the searched text instead of selecting an option.
     * @param {KeyboardEvent} event
     * @returns {boolean}
     */
    #isSpaceKey(event) {
        return event.key === " " && this.#typeAhead.isActive === false;
    }

    /**
     * @param {KeyboardEvent} event
     * @returns {boolean}
     */
    #isPrintableKey(event) {
        return event.key.length === 1 && event.ctrlKey === false && event.metaKey === false && event.altKey === false;
    }

    /**
     * @param {object} [settings]
     * @param {boolean} [settings.focusSearchInput]
     * @param {boolean} [settings.activateSelectedOption]
     */
    #open({ focusSearchInput = false, activateSelectedOption = true } = {}) {
        if (this.#isOpen === false) {
            this.#optionListProvider.show(focusSearchInput);
            this.#bindSearchInput();
        }

        if (activateSelectedOption && this.#optionListProvider.activeOption === null) {
            this.#optionListProvider.activateSelectedOrFirstOption();
        }
    }

    #close() {
        this.#typeAhead.reset();
        this.#optionListProvider.resetFilter();
        this.#optionListProvider.hide();
    }

    #commitActiveOption() {
        const activeOption = this.#optionListProvider.activeOption;

        if (activeOption === null) {
            return;
        }

        this.#selectOption(activeOption);
    }

    #focusFakeSelect() {
        this.#skipOpenOnNextFocus = true;
        this.#fakeSelect.focus();
        this.#skipOpenOnNextFocus = false;
    }

    /**
     * @param {EventTarget|null} target
     * @returns {boolean}
     */
    #isInsideOptionList(target) {
        return target instanceof HTMLElement && target.closest(`.${this.options.classes.optionList}`) !== null;
    }

    #bindSearchInput() {
        const searchInput = this.#optionListProvider.searchInput;

        if (searchInput === null || this.#searchInputBound) {
            return;
        }

        searchInput.addEventListener("keydown", this.#onSearchKeydown);
        searchInput.addEventListener("focusout", this.#onSearchFocusOut);
        this.#searchInputBound = true;
    }
}
