// Definition contract: schema, limits, semantic checks and parseDefinition (RF-02).
export { parseDefinition, type ParseDefinitionOptions } from './parse-definition';
export {
  DEFINITION_ISSUE_CODES,
  formatPath,
  type DefinitionIssue,
  type DefinitionIssueCode,
  type DefinitionPath,
  type DefinitionResult,
} from './issues';
export { DEFAULT_DEFINITION_LIMITS, type DefinitionLimits } from './limits';
export {
  FORMATS,
  RULE_KINDS,
  VALUE_KINDS,
  VALUE_OPS,
  type FieldKind,
  type Format,
  type Reading,
  type ValueKind,
  type ValueOp,
} from './operators';
export {
  CURRENT_SCHEMA_VERSION,
  SUPPORTED_SCHEMA_VERSIONS,
  type FormDefinition,
} from './schema/definition.schema';
export type {
  CheckboxField,
  DateField,
  FieldDefinition,
  GroupField,
  NumberField,
  SelectField,
  SelectOption,
  TextField,
  ValueField,
} from './schema/field.schema';
export type {
  AllCondition,
  AnyCondition,
  ComparisonCondition,
  Condition,
  RuleResultCondition,
} from './schema/condition.schema';
export type { OperatorRule, ValidatorRule, ValueRule } from './schema/rule.schema';
