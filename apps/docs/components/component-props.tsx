"use client";

import data from "@/lib/reference-data.json";

interface Prop {
	name: string;
	type: string;
	required: boolean;
	description: string;
}

export function ComponentProps({ name }: { name: string }) {
	const groups = data.groups as Array<{ items: Array<{ name: string; props: Prop[] }> }>;
	const item = groups.flatMap((group) => group.items).find((entry) => entry.name === name);

	if (!item || !item.props.length) {
		return <p className="oa-props__empty">Takes no props. It reads session state from the client.</p>;
	}

	return (
		<table className="oa-props">
			<thead>
				<tr>
					<th>Prop</th>
					<th>Type</th>
				</tr>
			</thead>
			<tbody>
				{item.props.map((prop) => (
					<tr key={prop.name}>
						<td>
							<code>{prop.name}</code>
							{prop.required ? <span className="oa-props__req">*</span> : null}
							{prop.description ? <span className="oa-props__doc">{prop.description}</span> : null}
						</td>
						<td>
							<code>{prop.type}</code>
						</td>
					</tr>
				))}
			</tbody>
		</table>
	);
}
