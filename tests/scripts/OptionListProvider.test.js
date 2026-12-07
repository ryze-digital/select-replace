import { SelectReplace } from "../../src/scripts/SelectReplace.js";

/**
 * @param {string} optionsHtml
 * @returns {{select: HTMLSelectElement, selectReplace: SelectReplace}}
 */
function createSelectReplace(optionsHtml) {
    document.body.innerHTML = `<select id="test" multiple data-placeholder="Please select …">${optionsHtml}</select>`;

    const select = document.getElementById("test");
    const selectReplace = new SelectReplace({ el: select });

    selectReplace.init();
    document.querySelector(".select-replace").click();

    return { select, selectReplace };
}

/**
 * @returns {HTMLDivElement[]}
 */
function getFakeOptions() {
    return Array.from(document.querySelectorAll('.option-list [role="option"]'));
}

describe("OptionListProvider", () => {
    afterEach(() => {
        document.body.innerHTML = "";
    });

    describe("data attributes", () => {
        it("copies all data attributes of the real option to the fake option", () => {
            createSelectReplace(`
                <option value="1" data-color="#ff0000" data-series-id="revenue">Revenue</option>
                <option value="2">EBIT</option>
            `);

            const [first, second] = getFakeOptions();

            expect(first.dataset.color).toBe("#ff0000");
            expect(first.dataset.seriesId).toBe("revenue");
            expect(second.dataset.color).toBeUndefined();
            expect(second.dataset.seriesId).toBeUndefined();
        });

        it("keeps the internal data-value and data-index attributes in control of the library", () => {
            createSelectReplace(`
                <option value="real-value" data-value="custom-value" data-index="42">Option</option>
            `);

            const [fakeOption] = getFakeOptions();

            expect(fakeOption.dataset.value).toBe("real-value");
            expect(fakeOption.dataset.index).toBe("0");
        });

        it("copies data attributes of options inside optgroups", () => {
            createSelectReplace(`
                <optgroup label="Group">
                    <option value="1" data-color="#00ff00">Grouped</option>
                </optgroup>
            `);

            const [fakeOption] = getFakeOptions();

            expect(fakeOption.dataset.color).toBe("#00ff00");
        });

        it("reflects changed data attributes after update()", () => {
            const { select, selectReplace } = createSelectReplace(`
                <option value="1" data-color="#ff0000">Option</option>
            `);

            select.querySelector("option").dataset.color = "#0000ff";
            selectReplace.update();

            const [fakeOption] = getFakeOptions();

            expect(fakeOption.dataset.color).toBe("#0000ff");
        });
    });
});
