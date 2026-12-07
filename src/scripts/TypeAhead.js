export class TypeAhead {
    /**
     * @type {string}
     */
    #buffer = "";

    /**
     * @type {number|null}
     */
    #timer = null;

    /**
     * @type {number}
     */
    #timeout;

    /**
     * @param {number} [timeout]
     */
    constructor(timeout = 500) {
        this.#timeout = timeout;
    }

    /**
     * @param {string} character
     * @returns {{prefix: string, includeActiveOption: boolean}}
     */
    push(character) {
        window.clearTimeout(this.#timer);

        this.#buffer += character.toLowerCase();
        this.#timer = window.setTimeout(this.reset, this.#timeout);

        const isSameCharacterRepeated = this.#buffer.split("").every((char) => {
            return char === this.#buffer[0];
        });

        if (isSameCharacterRepeated) {
            return { prefix: this.#buffer[0], includeActiveOption: false };
        }

        return { prefix: this.#buffer, includeActiveOption: true };
    }

    reset = () => {
        window.clearTimeout(this.#timer);
        this.#buffer = "";
    };
}
