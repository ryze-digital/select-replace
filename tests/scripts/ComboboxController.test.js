import { jest } from "@jest/globals";
import { SelectReplace } from "../../src/scripts/SelectReplace.js";

const OPTIONS = `
    <option value="apple">Apple</option>
    <option value="banana">Banana</option>
    <option value="blueberry">Blueberry</option>
    <option value="cherry">Cherry</option>
    <option value="durian" disabled>Durian</option>
`;

/**
 * @param {object} [config]
 * @param {boolean} [config.multiple]
 * @param {boolean} [config.disabled]
 * @param {string} [config.label]
 * @param {string} [config.value]
 * @param {object} [config.options]
 * @returns {{select: HTMLSelectElement, selectReplace: SelectReplace, combobox: HTMLDivElement}}
 */
function setup({
    multiple = false,
    disabled = false,
    label = '<label for="test">Fruit</label>',
    value = "",
    options = {},
} = {}) {
    const attributes = [multiple ? 'multiple data-placeholder="Please select …"' : "", disabled ? "disabled" : ""].join(
        " ",
    );

    document.body.innerHTML = `
        <form>
            <input id="before">
            ${label}
            <select id="test" ${attributes}>${OPTIONS}</select>
            <input id="after">
        </form>
    `;

    const select = document.getElementById("test");

    if (value !== "") {
        select.value = value;
    }

    const selectReplace = new SelectReplace({ el: select, ...options });

    selectReplace.init();

    return { select, selectReplace, combobox: document.querySelector(".select-replace") };
}

/**
 * @param {HTMLElement} el
 * @param {string} key
 * @param {object} [init]
 * @returns {KeyboardEvent}
 */
function keydown(el, key, init = {}) {
    const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init });

    el.dispatchEvent(event);

    return event;
}

/**
 * @returns {boolean}
 */
function isOpen() {
    return document.querySelector(".option-list")?.style.display === "block";
}

/**
 * @returns {HTMLDivElement|null}
 */
function getActiveOption() {
    return document.querySelector(".option-list .active");
}

/**
 * @param {string} value
 * @returns {HTMLDivElement}
 */
function getFakeOption(value) {
    return document.querySelector(`.option-list [data-value="${value}"]`);
}

describe("ComboboxController", () => {
    afterEach(() => {
        document.body.innerHTML = "";
        jest.useRealTimers();
    });

    describe("markup", () => {
        it("turns the fake select into a labelled combobox", () => {
            const { combobox } = setup();
            const label = document.querySelector("label");

            expect(combobox.getAttribute("role")).toBe("combobox");
            expect(combobox.tabIndex).toBe(0);
            expect(combobox.getAttribute("aria-haspopup")).toBe("listbox");
            expect(combobox.getAttribute("aria-expanded")).toBe("false");
            expect(label.id).toBe("test-label");
            expect(combobox.getAttribute("aria-labelledby")).toBe("test-label");
        });

        it("has no accessible name when the real select has none", () => {
            const { combobox } = setup({ label: "" });

            expect(combobox.hasAttribute("aria-labelledby")).toBe(false);
            expect(combobox.hasAttribute("aria-label")).toBe(false);
        });

        it("copies an aria-label of the real select", () => {
            document.body.innerHTML =
                '<select id="test" aria-label="Fruit"><option value="apple">Apple</option></select>';

            new SelectReplace({ el: document.getElementById("test") }).init();

            expect(document.querySelector(".select-replace").getAttribute("aria-label")).toBe("Fruit");
        });

        it("removes the real select from the tab order and the accessibility tree", () => {
            const { select } = setup();

            expect(select.tabIndex).toBe(-1);
            expect(select.getAttribute("aria-hidden")).toBe("true");
            expect(select.classList.contains("visually-hidden")).toBe(true);
        });

        it("connects the combobox with the listbox and its options once opened", () => {
            const { combobox } = setup();

            combobox.focus();

            const listbox = document.querySelector('[role="listbox"]');

            expect(listbox.id).toBe("test-listbox");
            expect(combobox.getAttribute("aria-controls")).toBe("test-listbox");
            expect(listbox.getAttribute("aria-labelledby")).toBe("test-label");
            expect(listbox.hasAttribute("aria-multiselectable")).toBe(false);
            expect(getFakeOption("apple").id).toBe("test-option-0");
            expect(getFakeOption("durian").id).toBe("test-option-4");
        });

        it("marks the listbox of a multiple select as multiselectable", () => {
            const { combobox } = setup({ multiple: true });

            combobox.focus();

            expect(document.querySelector('[role="listbox"]').getAttribute("aria-multiselectable")).toBe("true");
        });

        it("writes a generated id to selects without an id", () => {
            document.body.innerHTML = '<select><option value="apple">Apple</option></select>';

            const select = document.querySelector("select");

            new SelectReplace({ el: select }).init();
            document.querySelector(".select-replace").focus();

            expect(select.id).toMatch(/^select-replace-\d+$/);
            expect(document.querySelector('[role="listbox"]').id).toBe(`${select.id}-listbox`);
        });
    });

    describe("focus", () => {
        it("opens the list on focus without moving the visual focus into it", () => {
            const { combobox } = setup({ value: "banana" });

            combobox.focus();

            expect(isOpen()).toBe(true);
            expect(combobox.getAttribute("aria-expanded")).toBe("true");
            expect(combobox.classList.contains("has-focus")).toBe(true);
            expect(getActiveOption()).toBeNull();
            expect(combobox.hasAttribute("aria-activedescendant")).toBe(false);
        });

        it("moves the visual focus to the selected option with the first arrow key after opening on focus", () => {
            const { combobox } = setup({ value: "banana" });

            combobox.focus();
            keydown(combobox, "ArrowUp");

            expect(getActiveOption()).toBe(getFakeOption("banana"));
            expect(combobox.getAttribute("aria-activedescendant")).toBe("test-option-1");

            keydown(combobox, "ArrowDown");
            expect(getActiveOption()).toBe(getFakeOption("blueberry"));
        });

        it("does not open the list on focus when openOnFocus is disabled", () => {
            const { combobox } = setup({ options: { openOnFocus: false } });

            combobox.focus();

            expect(isOpen()).toBe(false);
            expect(combobox.classList.contains("has-focus")).toBe(true);
        });

        it("closes the list and removes the visual focus when the combobox loses focus", () => {
            const { combobox } = setup();

            combobox.focus();
            document.getElementById("after").focus();

            expect(isOpen()).toBe(false);
            expect(combobox.getAttribute("aria-expanded")).toBe("false");
            expect(combobox.hasAttribute("aria-activedescendant")).toBe(false);
            expect(combobox.classList.contains("has-focus")).toBe(false);
        });

        it("forwards focus from the real select to the combobox", () => {
            const { select, combobox } = setup();

            select.focus();

            expect(document.activeElement).toBe(combobox);
        });
    });

    describe("single select keyboard interaction", () => {
        it("opens the list with ArrowDown and moves through the enabled options", () => {
            const { combobox } = setup({ value: "banana", options: { openOnFocus: false } });

            combobox.focus();
            keydown(combobox, "ArrowDown");

            expect(isOpen()).toBe(true);
            expect(getActiveOption()).toBe(getFakeOption("banana"));

            keydown(combobox, "ArrowDown");
            expect(getActiveOption()).toBe(getFakeOption("blueberry"));

            keydown(combobox, "ArrowDown");
            keydown(combobox, "ArrowDown");
            expect(getActiveOption()).toBe(getFakeOption("cherry"));

            keydown(combobox, "ArrowUp");
            expect(getActiveOption()).toBe(getFakeOption("blueberry"));
        });

        it("only opens the list with Alt+ArrowDown", () => {
            const { combobox } = setup({ options: { openOnFocus: false } });

            combobox.focus();
            keydown(combobox, "ArrowDown", { altKey: true });

            expect(isOpen()).toBe(true);
            expect(getActiveOption()).toBeNull();
        });

        it("jumps to the first and last enabled option with Home and End", () => {
            const { combobox } = setup({ value: "banana" });

            combobox.focus();
            keydown(combobox, "End");
            expect(getActiveOption()).toBe(getFakeOption("cherry"));

            keydown(combobox, "Home");
            expect(getActiveOption()).toBe(getFakeOption("apple"));
        });

        it("moves ten options with PageDown and PageUp without leaving the list", () => {
            const { combobox } = setup({ value: "banana" });

            combobox.focus();
            keydown(combobox, "ArrowDown");
            keydown(combobox, "PageDown");
            expect(getActiveOption()).toBe(getFakeOption("cherry"));

            keydown(combobox, "PageUp");
            expect(getActiveOption()).toBe(getFakeOption("apple"));
        });

        it("selects the active option with Enter, closes the list and fires change once", () => {
            const { select, combobox } = setup({ value: "banana" });
            const onChange = jest.fn();

            select.addEventListener("change", onChange);
            combobox.focus();
            keydown(combobox, "ArrowDown");
            keydown(combobox, "ArrowDown");
            keydown(combobox, "Enter");

            expect(select.value).toBe("blueberry");
            expect(isOpen()).toBe(false);
            expect(onChange).toHaveBeenCalledTimes(1);
            expect(combobox.querySelector(".placeholder").textContent).toBe("Blueberry");
            expect(getFakeOption("blueberry").getAttribute("aria-selected")).toBe("true");
            expect(getFakeOption("banana").getAttribute("aria-selected")).toBe("false");
        });

        it("closes the list without change when confirming before moving the visual focus", () => {
            const { select, combobox } = setup({ value: "banana" });
            const onChange = jest.fn();

            select.addEventListener("change", onChange);
            combobox.focus();
            keydown(combobox, " ");

            expect(select.value).toBe("banana");
            expect(isOpen()).toBe(false);
            expect(onChange).not.toHaveBeenCalled();
        });

        it("closes the list with Escape without changing the selection", () => {
            const { select, combobox } = setup({ value: "banana" });
            const onChange = jest.fn();

            select.addEventListener("change", onChange);
            combobox.focus();
            keydown(combobox, "ArrowDown");
            const event = keydown(combobox, "Escape");

            expect(event.defaultPrevented).toBe(true);
            expect(isOpen()).toBe(false);
            expect(select.value).toBe("banana");
            expect(onChange).not.toHaveBeenCalled();
        });

        it("selects the active option with Tab and lets the focus move on", () => {
            const { select, combobox } = setup({ value: "banana" });

            combobox.focus();
            keydown(combobox, "ArrowDown");
            keydown(combobox, "ArrowDown");
            const event = keydown(combobox, "Tab");

            expect(event.defaultPrevented).toBe(false);
            expect(select.value).toBe("blueberry");
            expect(isOpen()).toBe(false);
        });

        it("selects the active option with Alt+ArrowUp and closes the list", () => {
            const { select, combobox } = setup({ value: "banana" });

            combobox.focus();
            keydown(combobox, "ArrowDown");
            keydown(combobox, "ArrowDown");
            keydown(combobox, "ArrowUp", { altKey: true });

            expect(select.value).toBe("blueberry");
            expect(isOpen()).toBe(false);
        });

        it("jumps to options by typing their first characters", () => {
            jest.useFakeTimers();

            const { combobox } = setup();

            combobox.focus();
            keydown(combobox, "b");
            expect(getActiveOption()).toBe(getFakeOption("banana"));

            keydown(combobox, "b");
            expect(getActiveOption()).toBe(getFakeOption("blueberry"));

            keydown(combobox, "b");
            expect(getActiveOption()).toBe(getFakeOption("banana"));

            jest.advanceTimersByTime(1100);
            keydown(combobox, "b");
            keydown(combobox, "l");
            expect(getActiveOption()).toBe(getFakeOption("blueberry"));

            jest.advanceTimersByTime(1100);
            keydown(combobox, "C");
            expect(getActiveOption()).toBe(getFakeOption("cherry"));
        });

        it("starts searching after the selected option", () => {
            const { combobox } = setup({ value: "banana", options: { openOnFocus: false } });

            combobox.focus();
            keydown(combobox, "b");

            expect(getActiveOption()).toBe(getFakeOption("blueberry"));
        });

        it("keeps the active option while it matches the typed characters", () => {
            const { combobox } = setup({ value: "blueberry", options: { openOnFocus: false } });

            combobox.focus();
            keydown(combobox, "b");
            expect(getActiveOption()).toBe(getFakeOption("banana"));

            keydown(combobox, "a");
            expect(getActiveOption()).toBe(getFakeOption("banana"));

            keydown(combobox, "n");
            expect(getActiveOption()).toBe(getFakeOption("banana"));
        });

        it("treats Space as part of the typed characters while typing", () => {
            jest.useFakeTimers();

            const { select, combobox } = setup();

            combobox.focus();
            keydown(combobox, "b");

            const event = keydown(combobox, " ");

            expect(event.defaultPrevented).toBe(true);
            expect(select.value).toBe("apple");
            expect(isOpen()).toBe(true);
            expect(getActiveOption()).toBe(getFakeOption("banana"));

            jest.advanceTimersByTime(1100);
            keydown(combobox, " ");

            expect(select.value).toBe("banana");
            expect(isOpen()).toBe(false);
        });

        it("ignores keys pressed during an input method composition", () => {
            const { select, combobox } = setup({ options: { openOnFocus: false } });

            combobox.focus();
            keydown(combobox, "b", { isComposing: true });

            expect(isOpen()).toBe(false);

            keydown(combobox, "ArrowDown");
            keydown(combobox, "Enter", { isComposing: true });

            expect(isOpen()).toBe(true);
            expect(select.value).toBe("apple");
        });

        it("opens the closed list when typing", () => {
            const { combobox } = setup({ options: { openOnFocus: false } });

            combobox.focus();
            keydown(combobox, "c");

            expect(isOpen()).toBe(true);
            expect(getActiveOption()).toBe(getFakeOption("cherry"));
        });
    });

    describe("multiple select keyboard interaction", () => {
        it("toggles the active option with Space and keeps the list open", () => {
            const { select, combobox } = setup({ multiple: true });
            const onChange = jest.fn();

            select.addEventListener("change", onChange);
            combobox.focus();
            keydown(combobox, "ArrowDown");
            keydown(combobox, "ArrowDown");
            keydown(combobox, " ");

            expect(select.querySelector('[value="banana"]').selected).toBe(true);
            expect(getFakeOption("banana").getAttribute("aria-selected")).toBe("true");
            expect(isOpen()).toBe(true);
            expect(combobox.querySelector(".placeholder").textContent).toBe("1 selected");

            keydown(combobox, "Enter");

            expect(select.querySelector('[value="banana"]').selected).toBe(false);
            expect(onChange).toHaveBeenCalledTimes(2);
        });

        it("closes the list with Tab without changing the selection", () => {
            const { select, combobox } = setup({ multiple: true });

            combobox.focus();
            keydown(combobox, "ArrowDown");
            keydown(combobox, "Tab");

            expect(isOpen()).toBe(false);
            expect(select.querySelectorAll("option:checked")).toHaveLength(0);
        });
    });

    describe("search", () => {
        it("renders the search input as editable combobox for the same listbox", () => {
            const { combobox } = setup({ options: { search: true } });

            combobox.focus();

            const searchInput = document.querySelector(".option-list-search");

            expect(searchInput.getAttribute("role")).toBe("combobox");
            expect(searchInput.getAttribute("aria-controls")).toBe("test-listbox");
            expect(searchInput.getAttribute("aria-autocomplete")).toBe("list");
            expect(searchInput.hasAttribute("aria-activedescendant")).toBe(false);
        });

        it("moves focus into the search input when typing or pressing Tab", () => {
            const { combobox } = setup({ options: { search: true, openOnFocus: false } });

            combobox.focus();
            const event = keydown(combobox, "b");

            const searchInput = document.querySelector(".option-list-search");

            expect(isOpen()).toBe(true);
            expect(event.defaultPrevented).toBe(false);
            expect(document.activeElement).toBe(searchInput);

            combobox.focus();
            keydown(combobox, "Tab");

            expect(document.activeElement).toBe(searchInput);
        });

        it("ignores keys pressed in the search input during an input method composition", () => {
            const { select, combobox } = setup({ options: { search: true } });

            combobox.focus();
            keydown(combobox, "Tab");

            const searchInput = document.querySelector(".option-list-search");

            keydown(searchInput, "ArrowDown");
            keydown(searchInput, "ArrowDown");
            keydown(searchInput, "Enter", { isComposing: true });

            expect(select.value).toBe("apple");
            expect(isOpen()).toBe(true);
        });

        it("navigates and selects from the search input and returns the focus", () => {
            const { select, combobox } = setup({ options: { search: true } });

            combobox.focus();
            keydown(combobox, "Tab");

            const searchInput = document.querySelector(".option-list-search");

            keydown(searchInput, "ArrowDown");
            expect(searchInput.getAttribute("aria-activedescendant")).toBe("test-option-0");

            keydown(searchInput, "ArrowDown");
            expect(searchInput.getAttribute("aria-activedescendant")).toBe("test-option-1");

            keydown(searchInput, "Enter");

            expect(select.value).toBe("banana");
            expect(isOpen()).toBe(false);
            expect(document.activeElement).toBe(combobox);
        });

        it("closes the list with Escape from the search input and returns the focus", () => {
            const { combobox } = setup({ options: { search: true } });

            combobox.focus();
            keydown(combobox, "Tab");
            keydown(document.querySelector(".option-list-search"), "Escape");

            expect(isOpen()).toBe(false);
            expect(document.activeElement).toBe(combobox);
            expect(combobox.classList.contains("has-focus")).toBe(true);
        });

        it("moves the visual focus to the first match when filtering", () => {
            const { combobox } = setup({ options: { search: true } });

            combobox.focus();
            keydown(combobox, "Tab");

            const searchInput = document.querySelector(".option-list-search");

            searchInput.value = "bl";
            searchInput.dispatchEvent(new Event("input"));

            expect(getFakeOption("apple").hidden).toBe(true);
            expect(getActiveOption()).toBe(getFakeOption("blueberry"));
        });
    });

    describe("mouse interaction", () => {
        it("toggles the list on click and focuses the combobox", () => {
            const { combobox } = setup();

            combobox.click();

            expect(document.activeElement).toBe(combobox);
            expect(isOpen()).toBe(true);
            expect(getActiveOption()).toBeNull();
            expect(combobox.hasAttribute("aria-activedescendant")).toBe(false);

            combobox.click();

            expect(isOpen()).toBe(false);
        });

        it("moves the visual focus to the selected option with the first arrow key after opening by click", () => {
            const { combobox } = setup({ value: "banana" });

            combobox.click();
            keydown(combobox, "ArrowDown");

            expect(getActiveOption()).toBe(getFakeOption("banana"));
        });

        it("selects a clicked option and closes the list", () => {
            const { select, combobox } = setup();

            combobox.click();
            getFakeOption("cherry").click();

            expect(select.value).toBe("cherry");
            expect(isOpen()).toBe(false);
        });

        it("ignores clicks on disabled options", () => {
            const { select, combobox } = setup();

            combobox.click();
            getFakeOption("durian").click();

            expect(select.value).toBe("apple");
            expect(isOpen()).toBe(true);
        });

        it("closes the list when clicking outside", () => {
            const { combobox } = setup();

            combobox.click();
            document.body.click();

            expect(isOpen()).toBe(false);
        });

        it("keeps the list open when the label of the real select is clicked", () => {
            const { select, combobox } = setup();

            select.focus();
            document.querySelector("label").click();

            expect(isOpen()).toBe(true);
            expect(combobox.getAttribute("aria-expanded")).toBe("true");
        });
    });

    describe("disabled select", () => {
        it("is neither focusable by keyboard nor openable", () => {
            const { combobox } = setup({ disabled: true });

            expect(combobox.tabIndex).toBe(-1);
            expect(combobox.getAttribute("aria-disabled")).toBe("true");

            combobox.focus();
            combobox.click();

            expect(document.querySelector(".option-list")).toBeNull();
        });

        it("becomes operable again after update()", () => {
            const { select, selectReplace, combobox } = setup({ disabled: true });

            select.disabled = false;
            selectReplace.update();

            expect(combobox.tabIndex).toBe(0);
            expect(combobox.hasAttribute("aria-disabled")).toBe(false);
        });
    });

    describe("destroy", () => {
        it("restores the real select", () => {
            const { select, selectReplace, combobox } = setup();

            combobox.focus();
            selectReplace.destroy();

            expect(select.hasAttribute("tabindex")).toBe(false);
            expect(select.hasAttribute("aria-hidden")).toBe(false);
            expect(select.classList.contains("visually-hidden")).toBe(false);
            expect(document.querySelector(".select-replace")).toBeNull();
            expect(document.querySelector(".option-list")).toBeNull();
        });
    });
});
