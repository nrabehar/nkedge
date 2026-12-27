import { type AccessModel } from '#/auth'

export interface SubjectOption {
	key: string
	type: string
	relation: string
	wildcard: boolean
}

export const parseSubject = (value: string): SubjectOption => {
	if (value.endsWith(':*')) {
		return { key: value, type: value.slice(0, -2), relation: '', wildcard: true }
	}
	const [type = value, relation = ''] = value.split('#')
	return { key: value, type, relation, wildcard: false }
}

type Definition = AccessModel['definitions'][number]
type Relation = Definition['relations'][number]

export const definitionOf = (model: AccessModel, type: string): Definition | undefined =>
	model.definitions.find((definition) => definition.name === type)

export const grantableRelations = (model: AccessModel, type: string): Relation[] =>
	definitionOf(model, type)?.relations.filter((relation) => !relation.derived) ?? []

export const grantableTypes = (model: AccessModel): string[] =>
	model.definitions
		.filter((definition) => definition.relations.some((relation) => !relation.derived))
		.map((definition) => definition.name)

export interface FixedSubject {
	type: string
	relation: string
	wildcard?: boolean
}

const accepts = (relation: Relation, subject: FixedSubject): boolean =>
	relation.subjects.some((value) => {
		const option = parseSubject(value)
		return (
			option.wildcard === (subject.wildcard ?? false) &&
			option.type === subject.type &&
			option.relation === subject.relation
		)
	})

export const relationsFor = (
	model: AccessModel,
	type: string,
	subject: FixedSubject | undefined,
): Relation[] => {
	const relations = grantableRelations(model, type)
	return subject ? relations.filter((relation) => accepts(relation, subject)) : relations
}

export const typesFor = (model: AccessModel, subject: FixedSubject | undefined): string[] =>
	grantableTypes(model).filter((type) => relationsFor(model, type, subject).length > 0)

export const permissionsOf = (model: AccessModel, type: string): string[] =>
	definitionOf(model, type)?.permissions ?? []

export const subjectTypes = (model: AccessModel): string[] => [
	...new Set(
		model.definitions.flatMap((definition) =>
			definition.relations.flatMap((relation) =>
				relation.subjects
					.map((value) => parseSubject(value))
					.filter((option) => !option.wildcard)
					.map((option) => option.type),
			),
		),
	),
]

export const membershipRelation = (model: AccessModel, type: string): string | undefined => {
	const used = new Set(
		model.definitions
			.flatMap((definition) =>
				definition.relations.flatMap((relation) => relation.subjects.map(parseSubject)),
			)
			.filter((option) => option.type === type && option.relation)
			.map((option) => option.relation),
	)
	return grantableRelations(model, type).find((relation) => used.has(relation.name))?.name
}

export const receiversFor = (
	model: AccessModel,
	type: string | undefined,
	relation: string | undefined,
): SubjectOption[] => {
	const types = type === undefined ? grantableTypes(model) : [type]
	const values = types.flatMap((item) =>
		grantableRelations(model, item)
			.filter((candidate) => relation === undefined || candidate.name === relation)
			.flatMap((candidate) => candidate.subjects),
	)
	return [...new Set(values)].map(parseSubject)
}
