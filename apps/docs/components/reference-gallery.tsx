"use client";

import { useState } from "react";
import { Live, liveNames } from "@/components/live-preview";
import data from "@/lib/reference-data.json";

interface Prop {
	name: string;
	type: string;
	required: boolean;
	description: string;
}

interface Item {
	name: string;
	title: string;
	description: string;
	files: number;
	path: string;
	dependencies: string[];
	props: Prop[];
}

function CopyCommand({ path }: { path: string }) {
	const [copied, setCopied] = useState(false);
	const command = `npx shadcn@latest add ${path}`;

	return (
		<button
			type="button"
			className="oa-copy"
			onClick={async () => {
				await navigator.clipboard.writeText(command);
				setCopied(true);
				setTimeout(() => setCopied(false), 1400);
			}}
			title={command}
		>
			<span className="oa-copy__text">{copied ? "Copied" : "Copy install command"}</span>
		</button>
	);
}

function Props({ props }: { props: Prop[] }) {
	if (!props.length) {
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
				{props.map((prop) => (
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

function Card({ item }: { item: Item }) {
	const hasPreview = liveNames.includes(item.name);

	return (
		<article className="oa-card" id={item.name}>
			<header className="oa-card__head">
				<a className="oa-card__name" href={`#${item.name}`}>
					{item.name}
				</a>
				<p>{item.description}</p>
			</header>

			{hasPreview ? (
				<div className="oa-card__preview" data-component={item.name}>
					<Live name={item.name} />
				</div>
			) : (
				<div className="oa-card__preview oa-card__preview--none">
					<span>Rendered inside another screen</span>
				</div>
			)}

			<footer className="oa-card__foot">
				<div className="oa-card__meta">
					<a href={item.path} className="oa-card__path">
						{item.path}
					</a>
					<span>
						{item.files} {item.files === 1 ? "file" : "files"}
					</span>
				</div>
				<CopyCommand path={item.path} />
			</footer>

			<details className="oa-card__props">
				<summary>Props ({item.props.length})</summary>
				<Props props={item.props} />
			</details>
		</article>
	);
}

export function ComponentReference() {
	const groups = data.groups as Array<{ title: string; blurb: string; items: Item[] }>;

	return (
		<>
			<div className="oa-jump">
				{groups.map((group) => (
					<a key={group.title} href={`#group-${group.title.replace(/\s+/g, "-").toLowerCase()}`}>
						{group.title}
					</a>
				))}
			</div>

			{groups.map((group) => (
				<section key={group.title} id={`group-${group.title.replace(/\s+/g, "-").toLowerCase()}`}>
					<h2>{group.title}</h2>
					{group.blurb ? <p>{group.blurb}</p> : null}
					<div className="oa-cards">
						{group.items.map((item) => (
							<Card key={item.name} item={item} />
						))}
					</div>
				</section>
			))}

			<p className="oa-cards__count">
				{data.total} items. Every preview is the installed component rendering in this page.
			</p>
		</>
	);
}
