export const SETTING_FILE_NAME = '.frbrc.js'
/**
 * An import directive: a line that consists only of optional indentation followed by
 * `// @import <path>`. Anything after the path is ignored.
 * Lines where other code precedes `//` are not directives and are left untouched.
 */
export const IMPORT_LINE_REGEXP = /^(\s*)\/\/\s*@import\s+(\S+).*$/
